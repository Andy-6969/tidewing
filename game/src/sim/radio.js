// The radio: tower and Saltmere Radio talk to the pilot as the sortie unfolds. Each call is built
// from what just happened (take-off clearance with the live wind, "ring 4 clean, 5 to go, next
// bears 250", landing clearance with the runway and wind, low-fuel diversions to the nearest
// field, storm-cell warnings, the touchdown grade) and stays on the HUD's radio box until the next.
import { AIRFIELDS, fieldById } from '../world/islands.js';
import { targetOf } from '../missions/objectives.js';
import { windReadout } from './wind.js';

const KT = 1.94384, FT = 3.28084;
const rwy = (f) => String(Math.round(f.heading / 10) || 36).padStart(2, '0');
const brg = (from, to) => Math.round(((Math.atan2(to.x - from.x, -(to.z - from.z)) * 180) / Math.PI + 360) % 360);
const pad3 = (d) => String(d).padStart(3, '0');
const km = (a, b) => (Math.hypot(b.x - a.x, b.z - a.z) / 1000).toFixed(1);

function nearestField(p) {
  let best = AIRFIELDS[0], d = Infinity;
  for (const f of AIRFIELDS) { const k = Math.hypot(f.x - p.x, f.z - p.z); if (k < d) { d = k; best = f; } }
  return { field: best, dist: d };
}

// Who is talking: the tower of a field within 5 km, otherwise the area controller.
function station(p) {
  const n = nearestField(p);
  return n.dist < 5000 ? `${n.field.name.replace(' Intl', '')} Tower` : 'Saltmere Radio';
}

function windText(sortie) {
  const w = windReadout(sortie.wind);
  return w.kt < 2 ? 'wind calm' : `wind ${pad3(w.fromDeg)} at ${w.kt}`;
}

function say(sortie, who, text) {
  sortie.radio = { who, text, t: sortie.time, freq: who.includes('Tower') ? '118.30' : '124.75' };
  sortie.radioLog = (sortie.radioLog || []).concat({ t: sortie.time, who, text }).slice(-12);
}

// Called once per fixed step after the objective update, with that step's events.
export function updateRadio(sortie, events) {
  const p = sortie.plane, s = sortie.steps[sortie.index];
  const call = p.spec.name.split(' ')[0];
  if (!sortie.radio) {
    if (p.onGround && p.rollingOn) say(sortie, `${p.rollingOn.name.replace(' Intl', '')} Tower`, `${call}, runway ${rwy(p.rollingOn)}, ${windText(sortie)}, cleared for take-off.`);
    else say(sortie, 'Saltmere Radio', `${call}, radar contact ${Math.round(p.pos.y * FT)} ft. ${sortie.mission.brief}`);
    return;
  }
  for (const e of events) {
    if (e.type === 'note' && e.kind === 'ring' && s?.type === 'rings') {
      const left = s.rings.length - sortie.state.ring;
      const next = targetOf(s, sortie.state);
      say(sortie, station(p), next
        ? `${call}, ring ${sortie.state.ring} ${e.text.startsWith('BULLSEYE') ? 'dead centre' : 'clean'}, ${left} to go. Next bears ${pad3(brg(p.pos, next))}, ${km(p.pos, next)} km.`
        : `${call}, last ring clean. Nice line.`);
    } else if (e.type === 'note' && e.kind === 'miss' && e.text.startsWith('MISSED RING')) {
      say(sortie, station(p), `${call}, you missed that ring. Come round and take it again.`);
    } else if (e.type === 'note' && e.kind === 'good' && e.text) {
      say(sortie, station(p), `${call}, copy: ${e.text.replace(/ \+\d+$/, '').toLowerCase()}.`);
    } else if (e.type === 'step' && s) {
      if (s.type === 'land' || s.type === 'refuel') {
        const f = fieldById(s.field);
        say(sortie, `${f.name.replace(' Intl', '')} Tower`, `${call}, ${km(p.pos, f)} km out, runway ${rwy(f)}, ${windText(sortie)}. Cleared to land, check gear and PAPI.`);
      } else {
        const t = targetOf(s, sortie.state);
        say(sortie, 'Saltmere Radio', t ? `${call}, next: ${t.label.toLowerCase()} bearing ${pad3(brg(p.pos, t))}, ${km(p.pos, t)} km.` : `${call}, proceed.`);
      }
    } else if (e.type === 'liftoff') {
      say(sortie, station(p), `${call}, airborne at ${Math.round(p.airspeed * KT)} kt. Climb on course, contact Saltmere Radio.`);
    } else if (e.type === 'touchdown') {
      say(sortie, station(p), e.water ? `${call}, on the water, ${e.fpm} fpm.` : `${call}, ${e.grade.label.toLowerCase()} touchdown, ${e.fpm} fpm, ${Math.abs(e.offset)} m off centre.`);
    } else if (e.type === 'crash') {
      say(sortie, 'Saltmere Radio', `Mayday relayed for ${call}. Rescue launching.`);
    }
  }
  // one-shot calls on the state of the aircraft and the weather
  const flags = (sortie.radioFlags ||= {});
  if (!flags.fuel && p.fuel < p.spec.fuel * 0.2 && !p.onGround) {
    flags.fuel = true;
    const n = nearestField(p.pos);
    say(sortie, 'Saltmere Radio', `${call}, you are showing low fuel. Nearest field ${n.field.name}, bearing ${pad3(brg(p.pos, n.field))}, ${(n.dist / 1000).toFixed(1)} km.`);
  }
  if (sortie.wind.inStorm && !flags.storm) { flags.storm = true; say(sortie, 'Saltmere Radio', `${call}, you are in the storm cell. Expect severe turbulence, keep your speed up.`); }
  if (!sortie.wind.inStorm) flags.storm = false;
  if (p.spec.retract && !p.gearDown && !p.onGround && p.agl < 90 && (p.flaps > 0 || p.airspeed < p.spec.cruise * 0.75) && !flags.gear) { flags.gear = true; say(sortie, station(p), `${call}, check gear down!`); }
  if (p.gearDown) flags.gear = false;
}
