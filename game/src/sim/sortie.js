// One sortie: a mission being flown. Owns the aircraft, the wind, the current objective step, the
// clock and the score, and turns each fixed step's events into progress, failure or a debrief.
import { FLEET } from '../aircraft/fleet.js';
import { createPlane, launchAirborne, stepFlight, readAttitude } from './flight-model.js';
import { resolveGround, checkTerrainStrike } from './ground-contact.js';
import { createWind, stepWind } from './wind.js';
import { startStep, updateStep, targetOf, stepText } from '../missions/objectives.js';
import { fieldById, runwayFrame } from '../world/islands.js';
import { updateWarnings } from './warnings.js';
import { updateRadio } from './radio.js';

export function createSortie(mission) {
  const spec = FLEET[mission.aircraft];
  let at;
  if (mission.start.field) {
    const f = fieldById(mission.start.field);
    const a = (f.heading * Math.PI) / 180;
    at = { x: f.x + Math.sin(a) * mission.start.along, z: f.z - Math.cos(a) * mission.start.along, y: f.elev + spec.gearHeight + 0.3, heading: a, throttle: 0 };
  } else {
    const s = mission.start.air;
    at = { x: s.x, y: s.y, z: s.z, heading: (s.heading * Math.PI) / 180, throttle: 0.65 };
  }
  const plane = createPlane(spec, at);
  if (mission.start.air) launchAirborne(plane, mission.start.air.speed);
  else { plane.onGround = true; plane.rollingOn = fieldById(mission.start.field); plane.stopped = true; }
  plane.fuel = spec.fuel * (mission.fuel ?? 1);
  readAttitude(plane);
  // fresh copies so a retry starts with every fire burning and every mark unshot
  const steps = JSON.parse(JSON.stringify(mission.steps));
  const sortie = {
    mission, plane, steps, index: 0, state: {}, time: 0, points: 0, bullseyes: 0,
    wind: createWind(mission.wind), touchdowns: [], feed: [], warnings: [], outcome: null, cause: '', track: [], marks: [],
  };
  startStep(steps[0], sortie.state, plane);
  return sortie;
}

export function currentStep(sortie) {
  return sortie.steps[sortie.index];
}

export function objectiveLine(sortie) {
  const step = currentStep(sortie);
  return step ? stepText(step, sortie.state, sortie.plane) : 'Mission complete';
}

export function currentTarget(sortie) {
  const step = currentStep(sortie);
  return step ? targetOf(step, sortie.state) : null;
}

// One fixed step of the whole sortie. ctl = { pitch, roll, yaw, throttle, brake, release }.
export function tickSortie(sortie, ctl, dt) {
  if (sortie.outcome) return [];
  const p = sortie.plane;
  const events = [];
  sortie.time += dt;
  p.throttle = ctl.throttle;
  const wind = stepWind(sortie.wind, p, dt);
  stepFlight(p, ctl, p.onGround ? wind.clone().multiplyScalar(0) : wind, dt);
  checkTerrainStrike(p, events);
  resolveGround(p, ctl, events, dt);
  for (const e of events) if (e.type === 'touchdown') sortie.touchdowns.push(e);
  // flight recorder: a sample every half second for the debrief's track and altitude profile
  if (sortie.time - (sortie.lastSample ?? -1) >= 0.5) {
    sortie.lastSample = sortie.time;
    sortie.track.push({ t: sortie.time, x: p.pos.x, y: p.pos.y, z: p.pos.z, kt: p.airspeed * 1.94384, stall: p.stalled });
  }
  for (const e of events) if (e.type === 'touchdown' || e.type === 'crash' || (e.type === 'note' && e.kind !== 'water' && e.kind !== 'info')) {
    sortie.marks.push({ t: sortie.time, x: p.pos.x, y: p.pos.y, z: p.pos.z, type: e.type, kind: e.kind, label: e.type === 'touchdown' ? `${e.fpm} fpm` : e.type === 'crash' ? 'CRASH' : e.text?.split(' ')[0] });
  }

  const step = currentStep(sortie);
  if (step) {
    const res = updateStep(step, sortie.state, p, events, dt, ctl);
    for (const n of res.notes) {
      sortie.points += n.score || 0;
      if (n.text?.startsWith('BULLSEYE')) sortie.bullseyes++;
      if (n.text) events.push({ type: 'note', ...n });
    }
    if (res.failed) fail(sortie, res.failed, events);
    if (res.done) {
      sortie.index++;
      events.push({ type: 'step', index: sortie.index });
      if (sortie.index >= sortie.steps.length) finish(sortie, events);
      else startStep(sortie.steps[sortie.index], sortie.state, p);
    }
  }
  for (const e of events) if (e.type === 'crash') fail(sortie, e.cause, events);
  if (!sortie.outcome) {
    if (p.damage >= 1) fail(sortie, 'Airframe failure: the wing gave up', events);
    else if (sortie.time > sortie.mission.limit) fail(sortie, `Out of time: ${Math.round(sortie.mission.limit / 60)} minute limit`, events);
    else if (p.fuel <= 0 && p.onGround && p.stopped) fail(sortie, 'Out of fuel: the engine is dry', events);
  }
  updateWarnings(sortie, events);
  updateRadio(sortie, events);
  return events;
}

function fail(sortie, cause, events) {
  if (sortie.outcome) return;
  sortie.outcome = 'failed';
  sortie.cause = cause;
  events.push({ type: 'failed', cause });
}

function finish(sortie, events) {
  sortie.outcome = 'complete';
  events.push({ type: 'complete' });
}

export function runSummary(sortie) {
  const p = sortie.plane;
  const td = sortie.touchdowns.at(-1);
  let centre = null;
  if (td?.field) centre = Math.abs(runwayFrame(fieldById(td.field), p.pos.x, p.pos.z).across);
  return {
    time: sortie.time, points: sortie.points, touchdowns: sortie.touchdowns, bullseyes: sortie.bullseyes,
    fuelLeft: p.fuel / p.spec.fuel, damage: p.damage, centre,
  };
}
