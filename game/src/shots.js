// Screenshot stager (?shot=cover|map|fire|debrief|storm|crash): puts a real sortie into a chosen
// moment by placing the aircraft and running the real sim, camera and effects forward, then draws
// one frame and sets the page title to "shot-ready" for tools/shots.mjs to capture.
import * as THREE from 'three';
import { STEP } from './sim/step.js';
import { readAttitude, launchAirborne } from './sim/flight-model.js';
import { approachPilot, steerTo } from './sim/autopilot.js';
import { fieldById } from './world/islands.js';
import { groundY } from './missions/objectives.js';
import { callout } from './fx/feel.js';

function place(plane, x, y, z, headingDeg, speed, pitchDeg = 0, bankDeg = 0) {
  plane.pos.set(x, y, z);
  plane.quat.setFromEuler(new THREE.Euler((pitchDeg * Math.PI) / 180, -(headingDeg * Math.PI) / 180, -(bankDeg * Math.PI) / 180, 'YXZ'));
  plane.onGround = false;
  launchAirborne(plane, speed);
  readAttitude(plane);
}

function settle(k, seconds, pilot) {
  const { app, tick, cam, particles, emitWorld, stepParticles, updateCam } = k;
  const frames = Math.round(seconds * 60);
  for (let f = 0; f < frames; f++) {
    const p = app.sortie.plane;
    if (pilot) Object.assign(app.ctl, pilot(p, f / 60));
    for (let i = 0; i < 2; i++) tick(STEP);
    stepParticles(particles, 1 / 60);
    emitWorld(particles, app.sortie, app.markers, 1 / 60);
    updateCam(cam, app.sortie.plane, 1 / 60);
  }
}

export function stageShot(params, k) {
  const { app, startMission, showCampaign, showDebrief, drawFrame, hudCanvas } = k;
  const kind = params.get('shot');
  const ready = () => { document.title = 'shot-ready'; };
  const W = hudCanvas.width, H = hudCanvas.height;
  const hold = { pitch: 0, roll: 0, yaw: 0, brake: false, release: false };

  if (kind === 'map') {
    app.progress = { stars: { 1: 3, 2: 3, 3: 2, 4: 3, 5: 1 }, best: {} };
    app.selected = 6;
    showCampaign();
    app.mode = 'shot';
    drawFrame(W, H, performance.now());
    return setTimeout(ready, 300);
  }
  if (kind === 'cover') {
    startMission(1);
    app.mode = 'shot';
    const s = app.sortie;
    // ring 4 over the south bay, Highcrag's snow peak ahead, the coast and town on the right
    s.index = 1; s.state.ring = 3; s.points = 450; s.bullseyes = 1; s.time = 74;
    const r = s.steps[1].rings[3], from = s.steps[1].rings[2];
    const hdg = (Math.atan2(r.x - from.x, -(r.z - from.z)) * 180) / Math.PI;
    const a = (hdg * Math.PI) / 180;
    place(s.plane, r.x - Math.sin(a) * 420, r.y + 28, r.z + Math.cos(a) * 420, hdg + 4, 52, -3, -8);
    s.plane.throttle = app.ctl.throttle = 0.62;
    s.plane.fuel = s.plane.spec.fuel * 0.82;
    s.radio = { who: 'Gullhaven Tower', freq: '118.30', t: 73.2, text: `Kestrel, ring 3 dead centre, 6 to go. Next bears ${String(Math.round((hdg + 360) % 360)).padStart(3, '0')}, 0.4 km. Then the western hills, watch the sink off the ridge.` };
    k.cam.mode = params.get('cam') || 'chase';
    settle(k, 2.4, (p) => ({ ...hold, roll: (-0.12 - p.bank) * 2, pitch: (-0.06 - p.pitch) * 2 - (p.vel.y + 2) * 0.06 }));
    callout(app.feel, 'BULLSEYE +150', 'good', true);
  }
  if (kind === 'circuit') {
    // Grand Circuit in the Swift: gear up, mixture lean on the long leg, logbook open (L)
    startMission(12);
    app.mode = 'shot';
    app.logbook = true;
    app.progress = { stars: { 1: 3, 2: 3, 3: 2, 4: 3, 5: 2, 6: 3, 7: 2, 8: 1, 9: 2, 10: 1, 11: 0, 12: 0 }, best: {} };
    const s = app.sortie;
    const n = Number(params.get('ring') || 6);
    s.index = 1; s.state.ring = n; s.points = 1150; s.bullseyes = 3; s.time = 168;
    const r = s.steps[1].rings[n], from = s.steps[1].rings[n - 1];
    const hdg = (Math.atan2(r.x - from.x, -(r.z - from.z)) * 180) / Math.PI;
    const a = (hdg * Math.PI) / 180;
    const back = Number(params.get('back') || 520);
    place(s.plane, r.x - Math.sin(a) * back, r.y + 26, r.z + Math.cos(a) * back, hdg + 3, 70, -2, Number(params.get('bank') || -10));
    s.plane.gearDown = false; s.plane.lean = true;
    s.plane.throttle = app.ctl.throttle = 0.78;
    s.plane.fuel = s.plane.spec.fuel * 0.41;
    s.radio = { who: 'Saltmere Radio', freq: '124.75', t: 166, text: `Swift, ring ${n} clean, ${12 - n} to go. Next bears ${String(Math.round((hdg + 360) % 360)).padStart(3, '0')}. Fuel is tight to Gullhaven, stay lean.` };
    k.cam.mode = params.get('cam') || 'chase';
    const bank = (Number(params.get('bank') || -10) * Math.PI) / 180;
    settle(k, 2.2, (p) => ({ ...hold, roll: (bank - p.bank) * 2, pitch: (-0.04 - p.pitch) * 2 - (p.vel.y + 1) * 0.05 }));
    callout(app.feel, 'BULLSEYE +150', 'good', true);
  }
  if (kind === 'vista') {
    // free viewpoint search: ?shot=vista&m=1&at=x,y,z,heading&cam=far&ring=3&bank=10
    startMission(Number(params.get('m') || 1));
    app.mode = 'shot';
    const s = app.sortie;
    const [x, y, z, h] = (params.get('at') || '0,300,2600,330').split(',').map(Number);
    if (params.has('step')) s.index = Number(params.get('step'));
    if (params.has('ring')) s.state.ring = Number(params.get('ring'));
    place(s.plane, x, y, z, h, 46, -2, Number(params.get('bank') || 0));
    k.cam.mode = params.get('cam') || 'chase';
    s.plane.throttle = app.ctl.throttle = 0.55;
    const bank = (Number(params.get('bank') || 0) * Math.PI) / 180;
    settle(k, 2, (p) => ({ ...hold, roll: (bank - p.bank) * 2, pitch: (-0.04 - p.pitch) * 2 - p.vel.y * 0.05 }));
  }
  if (kind === 'harbor') {
    // short final into Port Amsel 04 over the strait, last gate ahead
    startMission(2);
    app.mode = 'shot';
    const s = app.sortie;
    s.index = 0; s.state.ring = 3; s.points = 420; s.bullseyes = 1; s.time = 118;
    const r = s.steps[0].rings[3];
    const a = (40 * Math.PI) / 180;
    place(s.plane, r.x - Math.sin(a) * 330, r.y + 16, r.z + Math.cos(a) * 330, 40, 44, -3, -5);
    s.plane.throttle = app.ctl.throttle = 0.5;
    s.plane.flaps = 1;
    s.plane.fuel = s.plane.spec.fuel * 0.64;
    settle(k, 2.4, (p) => ({ ...hold, roll: (-0.08 - p.bank) * 2, pitch: (-0.05 - p.pitch) * 2 - (p.vel.y + 2.4) * 0.08 }));
    callout(app.feel, 'RING +100', 'ring', false);
  }
  if (kind === 'fire') {
    startMission(6);
    app.mode = 'shot';
    const s = app.sortie;
    s.index = 3; s.steps[1].fires[0].out = true; s.points = 450; s.time = 141;
    const f = s.steps[3].fires[0];
    s.plane.tankLoad = 800;
    // run in toward the second fire, tank full, a few seconds before the drop
    const gy = groundY(f.x, f.z);
    place(s.plane, f.x - 520, 150, f.z + 90, 80, 46, -3, 0);
    s.plane.throttle = app.ctl.throttle = 0.8;
    s.radio = { who: 'Saltmere Radio', freq: '124.75', t: 140, text: 'Pelican, copy: first fire out. Second fire bearing 080, 0.5 km. Tank full, drop from 120 ft and pull up over the ridge.' };
    settle(k, 5.6, (p) => ({ ...hold, roll: (-0.05 - p.bank) * 2, pitch: (125 + gy - p.pos.y) * 0.01 - p.vel.y * 0.05 }));
  }
  if (kind === 'debrief' || kind === 'approach') {
    startMission(2);
    app.mode = 'shot';
    const s = app.sortie;
    s.index = 1; s.points = 300; s.bullseyes = 1;
    const fld = fieldById('AMS');
    const a = (fld.heading * Math.PI) / 180;
    const back = kind === 'approach' ? 1500 : 1300;
    const tx = fld.x - Math.sin(a) * (fld.length / 2 + back), tz = fld.z + Math.cos(a) * (fld.length / 2 + back);
    place(s.plane, tx, fld.elev + 2 + back * Math.tan((3 * Math.PI) / 180), tz, fld.heading, 38, -2, 0);
    s.plane.flaps = 1;
    const pilot = approachPilot(fld);
    if (kind === 'approach') { settle(k, 4, (p) => ({ ...hold, ...pilot(p) })); }
    else {
      // fly the whole mission from its start: the route coupler through the gates, then the
      // approach coupler from the last gate to a full stop, so the recorder holds a real flight
      startMission(2);
      app.mode = 'shot';
      const run = app.sortie;
      for (let t = 0; t < 400 && !run.outcome; t += 1 / 60) {
        settle(k, 1 / 60, (p) => {
          if (run.index === 0) { const r = run.steps[0].rings[run.state.ring]; return { ...hold, ...steerTo(p, r) }; }
          return { ...hold, ...pilot(p) };
        });
      }
      showDebrief();
      app.mode = 'shot';
      settle(k, 0.5);
    }
  }
  drawFrame(W, H, performance.now());
  setTimeout(() => { drawFrame(W, H, performance.now()); ready(); }, 250);
}
