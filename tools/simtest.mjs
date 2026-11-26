// Flight self-test, no browser: flies scripted autopilot sorties through the real sim code and
// checks the physics answers the way a pilot expects (takes off, holds level, stalls when slow,
// grades a gentle touchdown, crashes a dive), then that every mission's first target is reachable.
//   node tools/simtest.mjs
import { register } from 'node:module';
register('./three-hooks.mjs', import.meta.url);

const { createSortie, tickSortie, currentTarget } = await import('../game/src/sim/sortie.js');
const { MISSIONS } = await import('../game/src/missions/campaign.js');
const { STEP } = await import('../game/src/sim/step.js');
const { heightAt, AIRFIELDS } = await import('../game/src/world/islands.js');

let failures = 0;
const check = (ok, label, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? '  ' + extra : ''}`); if (!ok) failures++; };
const KT = 1.94384, FT = 3.28084;

function fly(sortie, seconds, pilot) {
  const evs = [];
  for (let t = 0; t < seconds; t += STEP) {
    const ctl = { pitch: 0, roll: 0, yaw: 0, throttle: 0.7, brake: false, release: false, ...pilot(sortie.plane, t) };
    evs.push(...tickSortie(sortie, ctl, STEP));
    if (sortie.outcome) break;
  }
  return evs;
}

// 1. take-off roll from Gullhaven in the Kestrel
{
  const s = createSortie(MISSIONS[0]);
  const ev = fly(s, 40, (p, t) => ({ throttle: 1, pitch: p.airspeed * KT > 50 ? 0.5 : 0 }));
  check(ev.some((e) => e.type === 'liftoff') && s.plane.pos.y > 40, 'Kestrel takes off from Gullhaven 09', `alt ${Math.round(s.plane.pos.y * FT)} ft, ${Math.round(s.plane.airspeed * KT)} kt, outcome ${s.outcome || 'flying'} ${s.cause}`);
}
// 2. hands-off level flight holds altitude within 150 ft over a minute
{
  const s = createSortie(MISSIONS[1]);
  const y0 = s.plane.pos.y;
  fly(s, 60, () => ({ throttle: 0.55 }));
  check(Math.abs(s.plane.pos.y - y0) < 46 && !s.outcome, 'Hands-off cruise holds altitude', `${Math.round((s.plane.pos.y - y0) * FT)} ft drift, ${Math.round(s.plane.airspeed * KT)} kt`);
}
// 2b. a hands-off 30-degree bank is a real turn: at least 5 degrees a second, little height lost
{
  const s = createSortie(MISSIONS[1]);
  const y0 = s.plane.pos.y, h0 = s.plane.heading;
  fly(s, 10, (p) => ({ throttle: 0.7, roll: (0.52 - p.bank) * 2.5 }));
  const turned = (((s.plane.heading - h0) * 180) / Math.PI + 360) % 360;
  check(turned > 50 && Math.abs(s.plane.pos.y - y0) < 40, 'Hands-off 30-degree bank turns level', `${Math.round(turned)} deg in 10 s, ${Math.round((s.plane.pos.y - y0) * FT)} ft`);
}
// 3. idle power with the stick held back ends in a stall
{
  const s = createSortie(MISSIONS[1]);
  s.plane.pos.y = 900;
  let stalled = false;
  fly(s, 30, (p) => { if (p.stalled) stalled = true; return { throttle: 0, pitch: 1 }; });
  check(stalled, 'Idle power + full back stick stalls');
}
// 4. a straight-in approach to Gullhaven 09 ends in a graded touchdown
{
  const f = AIRFIELDS[0];
  const s = createSortie({ ...MISSIONS[1], start: { air: { x: f.x - 2300, y: f.elev + 120, z: f.z, heading: 90, speed: 40 } }, steps: [{ type: 'land', field: 'GUL' }] });
  let td = null;
  const ev = fly(s, 120, (p) => {
    const dist = f.x - 650 - p.pos.x; // to the threshold
    const want = f.elev + p.spec.gearHeight + Math.max(0, dist) * Math.tan((3 * Math.PI) / 180) + 1;
    const err = want - p.pos.y;
    const flare = p.agl < 6;
    return { throttle: flare ? 0 : Math.min(0.7, Math.max(0, 0.32 + err * 0.03)), pitch: flare ? 0.3 - p.vel.y * 0.1 : Math.max(-0.4, Math.min(0.4, err * 0.02 - p.vel.y * 0.05)), roll: -p.bank * 1.5, brake: p.onGround, yaw: Math.max(-0.5, Math.min(0.5, -(p.pos.z - f.z) * 0.03 - (p.heading - Math.PI / 2) * 2)) };
  });
  td = ev.find((e) => e.type === 'touchdown');
  check(!!td && s.outcome === 'complete', 'Autopilot approach lands on Gullhaven 09', td ? `${td.fpm} fpm, ${td.grade.label} ${td.grade.score}, offset ${td.offset} m` : `${s.outcome} ${s.cause}`);
}
// 5. a dive into the sea is a crash with a cause
{
  const s = createSortie(MISSIONS[2]);
  const ev = fly(s, 30, () => ({ pitch: -1, throttle: 1 }));
  const c = ev.find((e) => e.type === 'crash');
  check(!!c && s.outcome === 'failed', 'Diving into the sea crashes', c?.cause);
}
// 6. lean mixture stretches the tank; rich gives more climb
{
  const run = (lean) => {
    const s = createSortie(MISSIONS[2]);
    s.plane.pos.y = 700; s.plane.lean = lean;
    const f0 = s.plane.fuel, y0 = s.plane.pos.y;
    fly(s, 30, (p) => ({ throttle: 1, pitch: 0, roll: -p.bank * 1.5 }));
    return { burnt: f0 - s.plane.fuel, climb: s.plane.pos.y - y0 };
  };
  const rich = run(false), lean = run(true);
  check(lean.burnt < rich.burnt * 0.8 && lean.climb < rich.climb, 'Lean mixture burns less and climbs less', `burn ${rich.burnt.toFixed(2)} → ${lean.burnt.toFixed(2)} L, climb ${Math.round(rich.climb)} → ${Math.round(lean.climb)} m`);
}
// 7. Swift: a gear-up touchdown on a runway is a belly landing; gear down is a landing
{
  const f = AIRFIELDS[0];
  const land = (gearDown) => {
    const m = MISSIONS.find((x) => x.aircraft === 'swift') || MISSIONS[0];
    const s = createSortie({ ...m, aircraft: 'swift', start: { air: { x: f.x - 200, y: f.elev + 1.2 + 1.5, z: f.z, heading: 90, speed: 36 } }, steps: [{ type: 'land', field: 'GUL' }] });
    s.plane.gearDown = gearDown;
    const ev = fly(s, 20, (p) => ({ throttle: 0, pitch: 0.15 - p.vel.y * 0.2, roll: -p.bank * 1.5, brake: p.onGround }));
    return ev.find((e) => e.type === 'crash' || e.type === 'touchdown');
  };
  const up = land(false), down = land(true);
  check(up?.type === 'crash' && /gear-up/.test(up.cause) && down?.type === 'touchdown', 'Swift gear-up landing crashes, gear-down lands', `${up?.cause} / ${down?.type} ${down?.fpm ?? ''} fpm`);
}
// 8. every mission: target exists, start is clear of terrain, rings sit above ground
for (const m of MISSIONS) {
  const s = createSortie(m);
  const t = currentTarget(s);
  const p = s.plane;
  const clear = p.onGround || p.pos.y - Math.max(0, heightAt(p.pos.x, p.pos.z)) > 30;
  let ringsOk = true;
  for (const st of m.steps) if (st.type === 'rings') for (const r of st.rings) if (r.y - Math.max(0, heightAt(r.x, r.z)) < 12) ringsOk = false;
  check((t || m.steps[0].type === 'takeoff') && clear && ringsOk, `Mission ${m.id} ${m.name} sets up`, `start agl ${Math.round(p.pos.y - Math.max(0, heightAt(p.pos.x, p.pos.z)))} m`);
}
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
