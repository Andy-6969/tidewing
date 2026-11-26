// Game feel: turns sim events into the little reactions that make them land. Camera shake on a
// hard touchdown, stall buffet and storm turbulence; a short slow-motion beat on a bullseye or a
// butter landing; the call-out feed with the touchdown read-out ("BUTTER · 92 ft/min · 1.4 m");
// particles at the moment something happens.
import { emit } from './particles.js';

export function createFeel() {
  return { feed: [], slowUntil: 0 };
}

export function callout(feel, text, kind = 'good', big = false) {
  feel.feed.unshift({ text, kind, big, t: performance.now() });
  feel.feed.length = Math.min(feel.feed.length, 4);
}

export function feelEvents(feel, events, ctx) {
  const { cam, particles, plane, clock } = ctx;
  for (const e of events) {
    if (e.type === 'note' && e.text) {
      callout(feel, e.text, e.kind, e.kind === 'good');
      if (e.at && particles) emit(particles, e.kind === 'ring' ? 'spark' : e.kind === 'water' ? 'water' : 'spark', e.at, { x: 0, y: 6, z: 0 }, 24, 10);
      if (e.text.startsWith('BULLSEYE')) slowMo(feel, clock, 0.45);
    }
    if (e.type === 'touchdown') {
      callout(feel, `${e.grade.label} · ${e.fpm} ft/min${e.field ? ` · ${Math.abs(e.offset)} m off centre` : ''}`, 'land', true);
      cam.shake = Math.min(2.5, e.fpm / 260);
      if (particles) emit(particles, e.water ? 'spray' : 'tyre', plane.pos, { x: 0, y: 2, z: 0 }, 18, 3);
      if (e.grade.label === 'BUTTER') slowMo(feel, clock, 0.6);
    }
    if (e.type === 'crash') {
      cam.shake = 3;
      if (particles) { emit(particles, 'fireball', e.at, { x: 0, y: 4, z: 0 }, 40, 6); emit(particles, 'darksmoke', e.at, { x: 0, y: 6, z: 0 }, 20, 8); }
    }
    if (e.type === 'scoop') callout(feel, `SCOOPING · ${e.load} L`, 'near');
    if (e.type === 'liftoff') callout(feel, 'AIRBORNE', 'good');
  }
  if (plane.stalled) cam.shake = Math.max(cam.shake, 0.6);
  if (ctx.storm) cam.shake = Math.max(cam.shake, 0.35);
  if (clock.slowUntil && performance.now() > clock.slowUntil) { clock.slow = 1; clock.slowUntil = 0; }
}

function slowMo(feel, clock, seconds) {
  clock.slow = 0.35;
  clock.slowUntil = performance.now() + seconds * 1000;
}
