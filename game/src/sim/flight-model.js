// The flight model: one rigid body with a wing, an engine and a tail, stepped by sim/step.js.
// Forces: lift from angle of attack (with a real stall past spec.stallAlpha), induced and parasite
// drag, thrust that fades with airspeed, sideslip force and gravity. Rotation: the stick asks for a
// rate, control authority grows with dynamic pressure (sluggish when slow, crisp when fast), and the
// tail weathervanes the nose back into the relative wind. A soft trim assist holds the nose where
// lift equals weight when the stick is centred, so level flight is easy and slow flight is not.
import * as THREE from 'three';
import { cl0Of } from '../aircraft/fleet.js';

const G = 9.81;
const RHO = 1.225;
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3();
const _lift = new THREE.Vector3(), _force = new THREE.Vector3(), _air = new THREE.Vector3();
const _dq = new THREE.Quaternion(), _e = new THREE.Euler();

export function createPlane(spec, at) {
  return {
    spec,
    cl0: cl0Of(spec),
    pos: new THREE.Vector3(at.x, at.y, at.z),
    vel: new THREE.Vector3(),
    quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(at.pitch || 0, -(at.heading || 0), 0, 'YXZ')),
    rates: new THREE.Vector3(), // body pitch, yaw, roll rates (rad/s)
    throttle: at.throttle ?? 0.7,
    flaps: 0, // 0, 1, 2 notches
    gearDown: true, // only spec.retract aircraft can raise it
    lean: false, // mixture: lean burns a quarter less fuel for a tenth less power
    fuel: spec.fuel,
    damage: 0, // 0..1
    tankLoad: 0, // litres of water aboard (Pelican)
    cargo: spec.cargo,
    engineOn: true,
    onGround: false,
    // read-outs the HUD and warnings use, refreshed every step
    airspeed: 0, alpha: 0, beta: 0, gLoad: 1, stalled: false, climb: 0, heading: 0, pitch: 0, bank: 0,
  };
}

export function launchAirborne(plane, speed) {
  axes(plane);
  plane.vel.copy(_f).multiplyScalar(speed);
}

// Body axes in world space: _f forward (nose), _u up (canopy), _r right wing.
function axes(plane) {
  _f.set(0, 0, -1).applyQuaternion(plane.quat);
  _u.set(0, 1, 0).applyQuaternion(plane.quat);
  _r.set(1, 0, 0).applyQuaternion(plane.quat);
}

export function liftCoefficient(plane, alpha) {
  const s = plane.spec;
  const stall = s.stallAlpha + plane.flaps * 0.05;
  const base = plane.cl0 + plane.flaps * 0.22;
  if (alpha <= stall) return base + s.clSlope * Math.max(alpha, -0.35);
  // past the stall the lift breaks away and keeps falling with angle
  const peak = base + s.clSlope * stall;
  return Math.max(peak * 0.42, peak * (1 - (alpha - stall) * 2.6));
}

// Advance the aircraft by dt seconds. ctl: { pitch, roll, yaw } in -1..1, throttle 0..1 already set.
export function stepFlight(plane, ctl, wind, dt) {
  const s = plane.spec;
  axes(plane);
  _air.copy(plane.vel).sub(wind);
  const V = Math.max(_air.length(), 0.001);
  const vf = _air.dot(_f), vu = _air.dot(_u), vr = _air.dot(_r);
  const alpha = Math.atan2(-vu, Math.max(vf, 0.1));
  const beta = Math.atan2(vr, Math.max(vf, 0.1));
  const q = 0.5 * RHO * V * V;
  const qS = q * s.wingArea;
  const health = 1 - plane.damage * 0.45;

  // ---- forces
  const cl = liftCoefficient(plane, alpha) * health;
  const gearDrag = s.retract && !plane.gearDown ? -0.009 : 0;
  const cd = s.cd0 + gearDrag + s.inducedK * cl * cl + plane.flaps * 0.018 + plane.damage * 0.02 + (plane.tankLoad > 0 ? 0.006 : 0);
  _lift.copy(_u).addScaledVector(_air, -_u.dot(_air) / (V * V)).normalize().multiplyScalar(cl * qS);
  _force.copy(_lift);
  _force.addScaledVector(_air, -(cd * qS) / V);
  _force.addScaledVector(_r, -vr * q * s.wingArea * 0.035);
  const running = plane.engineOn && plane.fuel > 0;
  const thrust = running ? plane.throttle * s.thrust * Math.max(0, 1 - V / (s.vne * 1.25)) * (1 - plane.damage * 0.35) * (plane.lean ? 0.9 : 1) : 0;
  _force.addScaledVector(_f, thrust);
  const mass = s.mass + plane.tankLoad + plane.cargo * 60 + plane.fuel * 0.72;
  _force.y -= mass * G;

  plane.vel.addScaledVector(_force, dt / mass);
  plane.pos.addScaledVector(plane.vel, dt);

  // ---- rotation: the stick asks for rates, authority scales with airflow over the tail
  const authority = Math.min(1.15, (V / (s.cruise * 0.9)) ** 1.3) * (1 - plane.damage * 0.3);
  // auto-trim: the tail always settles toward the angle that holds the present load, so the stick
  // asks for pitch rate on top of a trimmed aircraft (and can still pull it past the stall)
  let trimAlpha = 0;
  if (!plane.onGround) {
    // a level turn needs the wing to carry weight / cos(bank): hands-off banking turns, not sinks
    const need = (mass * G) / Math.max(0.5, Math.cos(plane.bank)) / Math.max(qS, 1);
    trimAlpha = THREE.MathUtils.clamp((need - plane.cl0 - plane.flaps * 0.22) / s.clSlope, -0.06, 0.16);
  }
  // on the wheels the gear, not the tail, holds the nose: a rotation stays put until lift-off
  const weathervane = plane.onGround ? 0 : (trimAlpha - alpha) * 2.6 * Math.min(1, V / 20);
  // turn coordination: a banked wing turns the aircraft at g·tan(bank)/V, which in body axes is a
  // steady pitch rate of ω·sin(bank) and yaw rate of ω·cos(bank); fed forward so the nose tracks
  const bankC = THREE.MathUtils.clamp(plane.bank, -1.05, 1.05);
  const omega = plane.onGround || plane.stalled ? 0 : (G * Math.tan(bankC)) / Math.max(V, 12);
  const targetPitch = ctl.pitch * s.pitchRate * authority + weathervane + omega * Math.sin(bankC);
  // rudder right (ctl.yaw > 0) is a negative turn about the body's up axis
  const targetYaw = -ctl.yaw * s.yawRate * authority - beta * 2.2 * Math.min(1, V / 20) - omega * Math.cos(bankC);
  const targetRoll = -ctl.roll * s.rollRate * authority;
  const k = 1 - Math.exp(-dt * 7);
  plane.rates.x += (targetPitch - plane.rates.x) * k;
  plane.rates.y += (targetYaw - plane.rates.y) * k;
  plane.rates.z += (targetRoll - plane.rates.z) * k;
  if (plane.stalled) plane.rates.z += Math.sin(performance.now() * 0.013) * 0.04; // wing rock in the stall
  _dq.setFromEuler(_e.set(plane.rates.x * dt, plane.rates.y * dt, plane.rates.z * dt, 'YXZ'));
  plane.quat.multiply(_dq).normalize();

  // ---- fuel and read-outs
  if (running) plane.fuel = Math.max(0, plane.fuel - burnRate(plane) * (dt / 60));
  plane.airspeed = V;
  plane.alpha = alpha;
  plane.beta = beta;
  plane.gLoad = _lift.length() / (mass * G);
  plane.stalled = alpha > s.stallAlpha + plane.flaps * 0.05 && !plane.onGround && V > 3;
  plane.climb = plane.vel.y;
  readAttitude(plane);
}

// Litres a minute at the present throttle and mixture.
export function burnRate(plane) {
  return (0.15 + 0.85 * plane.throttle) * plane.spec.burn * (plane.lean ? 0.75 : 1);
}

// Seconds of flight left at the present burn.
export function endurance(plane) {
  return (plane.fuel / Math.max(0.01, burnRate(plane))) * 60;
}

export function readAttitude(plane) {
  axes(plane);
  plane.heading = (Math.atan2(_f.x, -_f.z) + Math.PI * 2) % (Math.PI * 2);
  plane.pitch = Math.asin(THREE.MathUtils.clamp(_f.y, -1, 1));
  const flatRight = _v.set(-_f.z, 0, _f.x).normalize(); // right of the nose, level
  plane.bank = Math.atan2(_u.dot(flatRight), _u.y); // positive = right wing down
  return plane;
}

export function forwardOf(plane, out = new THREE.Vector3()) {
  return out.set(0, 0, -1).applyQuaternion(plane.quat);
}
export function upOf(plane, out = new THREE.Vector3()) {
  return out.set(0, 1, 0).applyQuaternion(plane.quat);
}
