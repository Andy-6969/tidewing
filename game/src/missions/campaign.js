// The Tidewing Air Post campaign: twelve missions across the five islands, unlocked in order, each
// scored out of three stars (finish · beat par · land or fly clean) and remembered in localStorage.
import m01 from './m01-first-wings.js';
import m02 from './m02-harbor-post.js';
import m03 from './m03-lighthouse-slalom.js';
import m04 from './m04-supply-drop.js';
import m05 from './m05-highcrag-strip.js';
import m06 from './m06-fire-line.js';
import m07 from './m07-cinder-ring.js';
import m08 from './m08-long-ferry.js';
import m09 from './m09-storm-post.js';
import m10 from './m10-volcano-survey.js';
import m11 from './m11-reef-rescue.js';
import m12 from './m12-grand-circuit.js';

export const MISSIONS = [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12];

const KEY = 'tidewing.progress.v1';

export function loadProgress() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { stars: {}, best: {} }; } catch { return { stars: {}, best: {} }; }
}

export function saveResult(progress, result) {
  const id = result.mission.id;
  progress.stars[id] = Math.max(progress.stars[id] || 0, result.stars);
  progress.best[id] = Math.max(progress.best[id] || 0, result.score);
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* private mode */ }
  return progress;
}

export function unlocked(progress, mission) {
  return mission.id === 1 || (progress.stars[mission.id - 1] || 0) > 0;
}

export function totalStars(progress) {
  return Object.values(progress.stars).reduce((a, b) => a + b, 0);
}

// Debrief scoring: objective points, time against par, landing grade, fuel and airframe left.
export function scoreSortie(mission, run) {
  const timeBonus = Math.max(0, Math.round((mission.par - run.time) * 4));
  const landing = run.touchdowns.length ? run.touchdowns[run.touchdowns.length - 1].grade.score * 4 : 0;
  const fuel = Math.round(run.fuelLeft * 200);
  const airframe = Math.round((1 - run.damage) * 200);
  const score = run.points + timeBonus + landing + fuel + airframe;
  const lands = mission.steps.some((s) => s.type === 'land');
  const clean = lands ? (run.touchdowns.at(-1)?.grade.score ?? 0) >= 75 : run.damage < 0.05 && run.bullseyes >= 2;
  const stars = 1 + (run.time <= mission.par ? 1 : 0) + (clean ? 1 : 0);
  const rating = score > 1900 ? 'S' : score > 1400 ? 'A' : score > 900 ? 'B' : 'C';
  return { score, stars, rating, lines: [['Objectives', run.points], ['Time vs par', timeBonus], ['Landing', landing], ['Fuel left', fuel], ['Airframe', airframe]] };
}
