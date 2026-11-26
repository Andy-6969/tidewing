// The caution panel: which warnings are lit this frame, most urgent first, plus the one-shot
// call-outs the HUD flashes (NEAR MISS for skimming terrain fast, GUST, ENGINE OUT).
import { heightAt, AIRFIELDS, runwayFrame } from '../world/islands.js';

const KT = 1.94384;

export function updateWarnings(sortie, events) {
  const p = sortie.plane;
  const w = [];
  if (p.crashed) { sortie.warnings = w; return; }
  const lookAhead = Math.max(0, heightAt(p.pos.x + p.vel.x * 4, p.pos.z + p.vel.z * 4));
  const clearance = p.pos.y - lookAhead;
  if (!p.onGround && p.vel.y < -3 && clearance < -p.vel.y * 5) w.push({ id: 'PULL UP', level: 3 });
  if (p.stalled) w.push({ id: 'STALL', level: 3 });
  else if (!p.onGround && p.alpha > p.spec.stallAlpha * 0.82) w.push({ id: 'STALL WARNING', level: 2 });
  if (p.airspeed > p.spec.vne) { w.push({ id: 'OVERSPEED', level: 2 }); p.damage = Math.min(1, p.damage + 0.0015); }
  if (!p.onGround && p.agl < 90 && p.vel.y < -4.6) w.push({ id: 'SINK RATE', level: 2 });
  if (p.fuel <= 0) w.push({ id: 'ENGINE OUT', level: 3 });
  else if (p.fuel < p.spec.fuel * 0.15) w.push({ id: 'LOW FUEL', level: 2 });
  if (p.damage > 0.5) w.push({ id: 'DAMAGE', level: 2 });
  // a retractable gear left up below 300 ft, slow, with flaps out: the classic belly landing
  if (p.spec.retract && !p.gearDown && !p.onGround && p.agl < 90 && (p.flaps > 0 || p.airspeed < p.spec.cruise * 0.75)) w.push({ id: 'GEAR UP', level: 3 });
  // lean mixture at high power on a climb runs the engine hot
  if (p.lean && p.throttle > 0.85 && p.vel.y > 3) w.push({ id: 'MIXTURE LEAN', level: 1 });
  if (sortie.wind.inStorm) w.push({ id: 'TURBULENCE', level: 1 });
  else if (sortie.wind.gusting) w.push({ id: 'GUSTS', level: 1 });
  sortie.warnings = w.sort((a, b) => b.level - a.level);

  // near miss: fast and very low over land that is not a runway, at most every 4 s
  const ground = heightAt(p.pos.x, p.pos.z);
  sortie.nearMissCool = Math.max(0, (sortie.nearMissCool || 0) - 1 / 120);
  const onFinal = AIRFIELDS.some((f) => { const r = runwayFrame(f, p.pos.x, p.pos.z); return Math.abs(r.across) < 150 && Math.abs(r.along) < f.length / 2 + 1500; });
  if (!p.onGround && !onFinal && ground > 3 && p.agl < 14 && p.airspeed * KT > 70 && sortie.nearMissCool === 0) {
    sortie.nearMissCool = 4;
    sortie.points += 40;
    events.push({ type: 'note', kind: 'near', text: `NEAR MISS ${Math.round(p.agl * 3.28)} ft +40`, score: 40 });
  }
}
