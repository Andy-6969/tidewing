// The mission engine. A mission is a list of steps; each step is one objective type:
//   takeoff · rings (fly through in order) · land (touch down and stop on a named runway) ·
//   drop (release crates onto target circles) · scoop (skim the sea to fill the tank) ·
//   douse (drop the water on fires) · photo (pass low over survey marks) ·
//   refuel (land, stop, top up) · pickup (stop on the water inside a rescue circle)
// startStep / updateStep read the aircraft and the frame's events and say when a step is done,
// what the HUD should point at, and the line of text for the objective card.
import * as THREE from 'three';
import { heightAt, fieldById } from '../world/islands.js';

const _p = new THREE.Vector3();

export function groundY(x, z) {
  return Math.max(0, heightAt(x, z));
}

// Rings from a list of [x, z, height, absolute?, facing?] points: each faces along the path to the
// next one unless facing (degrees) is given. height is metres above the ground under the ring, or
// above sea level when absolute is true.
export function ringsAlong(points, radius = 26) {
  return points.map(([x, z, height, absolute, facing], i) => {
    const next = points[Math.min(points.length - 1, i + 1)], prev = points[Math.max(0, i - 1)];
    let dx = (i === points.length - 1 ? x - prev[0] : next[0] - x), dz = (i === points.length - 1 ? z - prev[1] : next[1] - z);
    if (facing !== undefined) { dx = Math.sin((facing * Math.PI) / 180); dz = -Math.cos((facing * Math.PI) / 180); }
    const y = absolute ? height : groundY(x, z) + height;
    return { x, z, y, r: radius, nx: dx / Math.hypot(dx, dz), nz: dz / Math.hypot(dx, dz) };
  });
}

export function targetOf(step, state) {
  switch (step.type) {
    case 'rings': { const r = step.rings[state.ring]; return r && { x: r.x, y: r.y, z: r.z, label: `RING ${state.ring + 1}/${step.rings.length}` }; }
    case 'land': case 'refuel': { const f = fieldById(step.field); return { x: f.x, y: f.elev, z: f.z, label: f.id }; }
    case 'drop': { const t = step.targets[Math.min(state.hits, step.targets.length - 1)]; return { x: t.x, y: groundY(t.x, t.z), z: t.z, label: 'DROP' }; }
    case 'douse': { const f = step.fires.find((x) => !x.out); return f && { x: f.x, y: groundY(f.x, f.z), z: f.z, label: 'FIRE' }; }
    case 'photo': { const m = step.marks.find((x) => !x.shot); return m && { x: m.x, y: groundY(m.x, m.z), z: m.z, label: m.name }; }
    case 'scoop': return { x: step.area.x, y: 0, z: step.area.z, label: 'SCOOP' };
    case 'pickup': return { x: step.spot.x, y: 0, z: step.spot.z, label: 'RESCUE' };
    default: return null;
  }
}

// Short checklist line for a step that is done or still to come (the live one uses stepText).
export function stepLabel(step) {
  switch (step.type) {
    case 'takeoff': return 'Take off';
    case 'rings': return `Fly ${step.rings.length} rings`;
    case 'land': return `Land at ${fieldById(step.field).name} ${String(Math.round(fieldById(step.field).heading / 10)).padStart(2, '0')}`;
    case 'refuel': return `Refuel at ${fieldById(step.field).name}`;
    case 'drop': return `Drop ${step.targets.length} crates`;
    case 'scoop': return `Scoop ${step.need} L of sea water`;
    case 'douse': return `Douse ${step.fires.length} fire${step.fires.length > 1 ? 's' : ''}`;
    case 'photo': return `Photograph ${step.marks.length} vents`;
    case 'pickup': return 'Pick up the survivors';
    default: return step.type;
  }
}

export function stepText(step, state, plane) {
  switch (step.type) {
    case 'takeoff': return 'Take off: full throttle, rotate at 50 kt';
    case 'rings': return `Fly through ring ${Math.min(state.ring + 1, step.rings.length)} of ${step.rings.length}`;
    case 'land': return `Land on ${fieldById(step.field).name} and stop`;
    case 'refuel': return `Land at ${fieldById(step.field).name}, stop to refuel`;
    case 'drop': return `Drop crates on target ${Math.min(state.hits + 1, step.targets.length)}/${step.targets.length} · ${plane.cargo} aboard [B]`;
    case 'scoop': return `Skim the sea to scoop water · ${Math.round(plane.tankLoad)}/${step.need} L`;
    case 'douse': return `Douse fires ${step.fires.filter((f) => f.out).length}/${step.fires.length} · drop [B]`;
    case 'photo': return `Survey marks: ${step.marks.filter((m) => m.shot).length}/${step.marks.length} below ${step.maxAgl} ft`;
    case 'pickup': return 'Land on the water in the rescue circle and stop';
    default: return '';
  }
}

export function startStep(step, state, plane) {
  state.ring = 0; state.hits = 0; state.crates = []; state.drops = 0;
  if (step.type === 'drop') plane.cargo = Math.max(plane.cargo, step.targets.length);
}

// Returns { done, failed, notes[] } for this frame.
export function updateStep(step, state, plane, events, dt, input) {
  const notes = [];
  let done = false;
  switch (step.type) {
    case 'takeoff':
      done = !plane.onGround && plane.agl > 15;
      break;
    case 'rings': {
      const r = step.rings[state.ring];
      if (!r) { done = true; break; }
      // signed distance to the ring's plane: crossing it from behind inside the radius scores
      const side = (plane.pos.x - r.x) * r.nx + (plane.pos.z - r.z) * r.nz;
      if (state.lastSide !== undefined && state.lastSide < 0 && side >= 0) {
        const dist = Math.hypot(plane.pos.x - r.x - side * r.nx, plane.pos.y - r.y, plane.pos.z - r.z - side * r.nz);
        if (dist <= r.r) {
          notes.push({ kind: 'ring', text: dist < r.r * 0.35 ? 'BULLSEYE +150' : 'RING +100', score: dist < r.r * 0.35 ? 150 : 100, at: { x: r.x, y: r.y, z: r.z } });
          state.ring++;
          state.lastSide = undefined;
          if (state.ring >= step.rings.length) done = true;
          break;
        } else if (dist < r.r * 2.2) notes.push({ kind: 'miss', text: 'MISSED RING · turn back', score: 0 });
      }
      state.lastSide = side;
      break;
    }
    case 'land': case 'refuel':
      for (const e of events) if (e.type === 'touchdown' && e.field === step.field) state.touch = e;
      if (state.touch && plane.onGround && plane.stopped && plane.rollingOn?.id === step.field) {
        done = true;
        if (step.type === 'refuel') { plane.fuel = plane.spec.fuel; notes.push({ kind: 'good', text: 'TANKS FULL', score: 50 }); }
      }
      break;
    case 'drop':
      if (input.release && plane.cargo > 0 && !plane.onGround) {
        plane.cargo--;
        state.crates.push({ pos: plane.pos.clone(), vel: plane.vel.clone(), chute: false, landed: false });
        notes.push({ kind: 'info', text: 'CRATE AWAY', score: 0 });
      }
      for (const c of state.crates) {
        if (c.landed) continue;
        c.vel.y -= 9.81 * dt;
        if (c.pos.y < plane.pos.y - 25 || c.chute) { c.chute = true; c.vel.multiplyScalar(1 - 1.6 * dt); c.vel.y = Math.max(c.vel.y, -7); }
        c.pos.addScaledVector(c.vel, dt);
        const gy = groundY(c.pos.x, c.pos.z);
        if (c.pos.y <= gy) {
          c.pos.y = gy; c.landed = true;
          const t = step.targets[state.hits];
          const miss = t ? Math.hypot(c.pos.x - t.x, c.pos.z - t.z) : 999;
          if (t && miss <= t.r) {
            const pts = Math.round(300 - (miss / t.r) * 200);
            notes.push({ kind: 'good', text: `ON TARGET ${Math.round(miss)} m +${pts}`, score: pts, at: c.pos.clone() });
            state.hits++;
          } else notes.push({ kind: 'miss', text: `MISSED BY ${Math.round(miss)} m`, score: 0, at: c.pos.clone() });
        }
      }
      if (state.hits >= step.targets.length) done = true;
      else if (plane.cargo === 0 && state.crates.every((c) => c.landed)) return { done: false, failed: 'Out of crates before every target was supplied', notes };
      break;
    case 'scoop':
      done = plane.tankLoad >= step.need;
      break;
    case 'douse':
      if (input.release && plane.tankLoad > 0) {
        for (const f of step.fires) {
          if (f.out) continue;
          _p.set(f.x, groundY(f.x, f.z), f.z);
          const horiz = Math.hypot(plane.pos.x - f.x, plane.pos.z - f.z);
          const lead = Math.hypot(plane.pos.x + plane.vel.x * 2.2 - f.x, plane.pos.z + plane.vel.z * 2.2 - f.z);
          if (Math.min(horiz, lead) < 70 && plane.pos.y - _p.y < 110) {
            f.out = true;
            notes.push({ kind: 'good', text: 'FIRE OUT +250', score: 250, at: _p.clone() });
          }
        }
        notes.push({ kind: 'water', text: plane.tankLoad > 0 ? 'WATER AWAY' : '', score: 0 });
        plane.tankLoad = 0;
      }
      done = step.fires.every((f) => f.out);
      break;
    case 'photo':
      for (const m of step.marks) {
        if (m.shot) continue;
        const horiz = Math.hypot(plane.pos.x - m.x, plane.pos.z - m.z);
        const aglFt = (plane.pos.y - groundY(m.x, m.z)) * 3.28084;
        if (horiz < 140 && aglFt < step.maxAgl) { m.shot = true; notes.push({ kind: 'good', text: `PHOTO: ${m.name} +120`, score: 120 }); }
        else if (horiz < 140 && !m.warned) { m.warned = true; notes.push({ kind: 'miss', text: `TOO HIGH FOR ${m.name}`, score: 0 }); }
      }
      done = step.marks.every((m) => m.shot);
      break;
    case 'pickup': {
      const d = Math.hypot(plane.pos.x - step.spot.x, plane.pos.z - step.spot.z);
      if (plane.onGround && plane.stopped && d < step.spot.r) { done = true; notes.push({ kind: 'good', text: 'SURVIVORS ABOARD +300', score: 300 }); }
      break;
    }
  }
  return { done, notes };
}
