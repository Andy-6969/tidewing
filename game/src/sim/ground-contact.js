// Everything that happens where the aircraft meets the world: touchdowns graded on sink rate,
// centreline and bank; rolling with brakes and nose-wheel steering; float landings and water
// scooping for the Pelican; hard landings that cost damage; and crashes that say what went wrong
// ("Stalled into the sea at 44 kt", "Hit Highcrag ridge at 410 ft").
import * as THREE from 'three';
import { heightAt, AIRFIELDS, runwayFrame, nearestIsland } from '../world/islands.js';
import { readAttitude } from './flight-model.js';

const KT = 1.94384, FT = 3.28084, FPM = 196.85;
const _f = new THREE.Vector3();

export function surfaceAt(x, z) {
  const h = heightAt(x, z);
  return { h: Math.max(h, 0), water: h < 0.2 };
}

export function runwayUnder(x, z) {
  for (const f of AIRFIELDS) {
    const r = runwayFrame(f, x, z);
    if (Math.abs(r.along) <= f.length / 2 + 15 && Math.abs(r.across) <= f.width / 2 + 4) return { field: f, ...r };
  }
  return null;
}

export function gradeTouchdown(fpm, offset, bank) {
  const score = Math.max(0, 100 - Math.max(0, fpm - 60) * 0.11 - Math.abs(offset) * 2.2 - Math.abs(bank) * 1.6);
  const label = fpm < 140 ? 'BUTTER' : fpm < 300 ? 'SMOOTH' : fpm < 520 ? 'FIRM' : 'HARD';
  return { score: Math.round(score), label };
}

function crash(plane, events, cause) {
  if (plane.crashed) return;
  plane.crashed = true;
  plane.engineOn = false;
  plane.vel.multiplyScalar(0.05);
  events.push({ type: 'crash', cause, at: plane.pos.clone() });
}

// Called every fixed step after the flight model. Pushes touchdown / crash / scoop events.
export function resolveGround(plane, input, events, dt) {
  if (plane.crashed) return;
  const s = plane.spec;
  const surf = surfaceAt(plane.pos.x, plane.pos.z);
  const wheels = plane.pos.y - s.gearHeight;
  const aglBefore = wheels - surf.h;
  plane.agl = aglBefore;
  // airborne once the wheels are clear, or the wing is already carrying the climb (a step at
  // 120 Hz moves a 4 m/s climb only 3 cm, which must not be snapped back onto the runway)
  if (aglBefore > 0.05 || (!plane.onGround && aglBefore > 0) || (plane.onGround && plane.vel.y > 0.4 && aglBefore > -0.02)) {
    if (plane.onGround) { plane.onGround = false; events.push({ type: 'liftoff', field: plane.rollingOn?.id }); }
    return;
  }
  const kt = plane.airspeed * KT;
  const sink = -plane.vel.y;
  const bank = (plane.bank * 180) / Math.PI;
  const pitch = (plane.pitch * 180) / Math.PI;
  const rwy = runwayUnder(plane.pos.x, plane.pos.z);
  const amphib = s.layout === 'amphibian';
  const place = surf.water ? 'the sea' : rwy ? rwy.field.name : nearestIsland(plane.pos.x, plane.pos.z).name;

  if (!plane.onGround) {
    // first contact: is this a landing or an accident?
    const fpm = sink * FPM;
    if (surf.water && !amphib) return crash(plane, events, `Ditched into ${place} at ${Math.round(kt)} kt`);
    if (!surf.water && !rwy && kt > 25) return crash(plane, events, `Hit ${place} at ${Math.round(kt)} kt, ${Math.round(Math.max(0, plane.pos.y) * FT)} ft`);
    if (plane.stalled && fpm > 500) return crash(plane, events, `Stalled into ${place} at ${Math.round(kt)} kt`);
    if (fpm > 900) return crash(plane, events, `Slammed into ${place}: sank ${Math.round(fpm)} ft/min`);
    if (!plane.gearDown && !surf.water) return crash(plane, events, `Landed gear-up on ${place}: belly slide at ${Math.round(kt)} kt`);
    if (Math.abs(bank) > 14) return crash(plane, events, `Caught a wingtip on ${place}: ${Math.round(Math.abs(bank))}° bank`);
    if (pitch < -6) return crash(plane, events, `Nosed into ${place} at ${Math.round(kt)} kt`);
    if (kt > s.vne * KT * 0.9) return crash(plane, events, `Too fast for ${place}: ${Math.round(kt)} kt`);
    const offset = rwy ? rwy.across : 0;
    const grade = gradeTouchdown(fpm, offset, bank);
    if (fpm > 520) plane.damage = Math.min(1, plane.damage + 0.22);
    plane.onGround = true;
    plane.rollingOn = rwy ? rwy.field : null;
    events.push({ type: 'touchdown', fpm: Math.round(fpm), offset: +offset.toFixed(1), bank: +bank.toFixed(1), kt: Math.round(kt), water: surf.water, field: rwy?.field.id || null, grade });
  }

  // rolling (or floating): sit on the surface, bleed speed, keep the nose where the wheels allow
  plane.pos.y = surf.h + s.gearHeight;
  if (plane.vel.y < 0) plane.vel.y = 0;
  _f.set(0, 0, -1).applyQuaternion(plane.quat);
  _f.y = 0; _f.normalize();
  const along = plane.vel.dot(_f);
  const brake = input.brake ? (surf.water ? 0.25 : 0.42) : surf.water ? 0.05 : 0.025;
  const slowed = Math.sign(along) * Math.max(0, Math.abs(along) - brake * 9.81 * dt);
  plane.vel.x = _f.x * slowed;
  plane.vel.z = _f.z * slowed;
  // level the wings and settle the nose onto the gear
  const e = new THREE.Euler().setFromQuaternion(plane.quat, 'YXZ');
  e.z *= 0.85;
  if (e.x < 0) e.x *= 0.8;
  // below rotation speed the nose wheel sinks back; above it the tail can sit down to 14 degrees
  if (plane.airspeed < s.cruise * 0.5) e.x *= 0.96;
  e.x = Math.min(e.x, 0.24);
  plane.quat.setFromEuler(e);
  readAttitude(plane);
  if (!surf.water && !rwy && plane.airspeed > 9) return crash(plane, events, `Ran off the runway at ${Math.round(kt)} kt`);
  if (amphib && surf.water && plane.tankLoad < s.tank && plane.airspeed > 16) {
    const before = plane.tankLoad;
    plane.tankLoad = Math.min(s.tank, plane.tankLoad + 160 * dt);
    if (before === 0 || Math.floor(before / 200) !== Math.floor(plane.tankLoad / 200)) events.push({ type: 'scoop', load: Math.round(plane.tankLoad) });
  }
  plane.stopped = plane.airspeed < 1.5;
}

// Terrain strike while airborne (ridges, the volcano rim): checked every step before contact.
export function checkTerrainStrike(plane, events) {
  if (plane.crashed || plane.onGround) return;
  const h = heightAt(plane.pos.x, plane.pos.z);
  if (h > 2 && plane.pos.y < h + 0.6 && !runwayUnder(plane.pos.x, plane.pos.z)) {
    crash(plane, events, `Flew into ${nearestIsland(plane.pos.x, plane.pos.z).name} terrain at ${Math.round(plane.pos.y * FT)} ft`);
  }
}
