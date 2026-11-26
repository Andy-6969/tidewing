// A simple approach coupler: flies the 3-degree glide path to a runway threshold, holds the
// centreline with rudder, flares at 6 m and brakes on the ground. Used by the attract-mode demo,
// the screenshot stager and the self-test to fly real approaches through the real flight model.
import { runwayFrame } from '../world/islands.js';

// Route coupler: turns toward a point with up to 30 degrees of bank and holds its altitude.
export function steerTo(p, target) {
  const want = Math.atan2(target.x - p.pos.x, -(target.z - p.pos.z));
  let err = want - p.heading;
  err = Math.atan2(Math.sin(err), Math.cos(err));
  const bankWant = Math.max(-0.52, Math.min(0.52, err * 1.6));
  const climbWant = Math.max(-6, Math.min(6, (target.y - p.pos.y) * 0.15));
  return {
    roll: Math.max(-1, Math.min(1, (bankWant - p.bank) * 2.5)),
    pitch: Math.max(-0.6, Math.min(0.6, (climbWant - p.vel.y) * 0.12)),
    yaw: 0,
    throttle: 0.62,
    brake: false,
  };
}

export function approachPilot(field) {
  const a = (field.heading * Math.PI) / 180;
  return (p) => {
    const r = runwayFrame(field, p.pos.x, p.pos.z);
    const toThreshold = -field.length / 2 - r.along; // metres still to fly to the near end
    const want = field.elev + p.spec.gearHeight + Math.max(0, toThreshold) * Math.tan((3 * Math.PI) / 180) + 1;
    const err = want - p.pos.y;
    const flare = p.agl < 6;
    // intercept the extended centreline: aim up to 30 degrees off the runway heading, by bank
    const course = a + Math.max(-0.5, Math.min(0.5, -r.across * 0.004));
    let hdgErr = p.heading - course;
    hdgErr = Math.atan2(Math.sin(hdgErr), Math.cos(hdgErr));
    const low = p.agl < 25;
    const bankWant = low ? 0 : Math.max(-0.4, Math.min(0.4, -hdgErr * 1.6));
    return {
      throttle: flare || p.onGround ? 0 : Math.min(0.7, Math.max(0, 0.32 + err * 0.03)),
      // the flare holds a gentle 0.9 m/s sink instead of floating along the runway
      pitch: flare ? Math.max(-0.3, Math.min(0.4, (-0.9 - p.vel.y) * 0.25)) : Math.max(-0.4, Math.min(0.4, err * 0.02 - p.vel.y * 0.05 + Math.abs(p.bank) * 0.2)),
      roll: Math.max(-1, Math.min(1, (bankWant - p.bank) * 2.5)),
      yaw: low ? Math.max(-0.5, Math.min(0.5, -r.across * 0.03 - hdgErr * 2)) : 0,
      brake: p.onGround,
    };
  };
}
