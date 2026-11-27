// Wind and turbulence: a steady wind from the mission's direction, gusts that swell and fade on a
// slow sine pair, and storm cells that shove the aircraft about and cost a little airframe if you
// fly through them fast. The HUD shows the live wind arrow and the gust state.
import * as THREE from 'three';

export function createWind(cfg = {}) {
  const from = ((cfg.from ?? 270) * Math.PI) / 180; // direction it blows FROM, degrees
  const speed = cfg.speed ?? 3;
  return {
    base: new THREE.Vector3(-Math.sin(from), 0, Math.cos(from)).multiplyScalar(speed),
    gust: cfg.gust ?? 0,
    storm: cfg.storm || null, // { x, z, r }
    now: new THREE.Vector3(),
    gusting: false,
    t: 0,
  };
}

export function stepWind(wind, plane, dt) {
  wind.t += dt;
  const g = wind.gust * (0.5 + 0.5 * Math.sin(wind.t * 0.7) * Math.sin(wind.t * 0.23 + 1.1));
  wind.gusting = g > wind.gust * 0.6 && wind.gust > 0;
  wind.now.copy(wind.base).multiplyScalar(1 + g / Math.max(1, wind.base.length()));
  wind.now.y = Math.sin(wind.t * 1.9) * g * 0.25;
  wind.inStorm = false;
  if (wind.storm) {
    const d = Math.hypot(plane.pos.x - wind.storm.x, plane.pos.z - wind.storm.z);
    if (d < wind.storm.r) {
      wind.inStorm = true;
      const k = 1 - d / wind.storm.r;
      wind.now.x += Math.sin(wind.t * 3.1) * 9 * k;
      wind.now.y += Math.sin(wind.t * 2.3 + 0.5) * 6 * k;
      wind.now.z += Math.cos(wind.t * 2.7) * 9 * k;
      if (plane.airspeed > plane.spec.cruise * 1.25) plane.damage = Math.min(1, plane.damage + dt * 0.03 * k);
    }
  }
  return wind.now;
}

// The weather radar card: turbulence level, gust spread and where the storm cell sits from here.
export function weatherReadout(wind, plane) {
  const turb = wind.inStorm ? 'SEVERE' : wind.gusting ? 'MODERATE' : wind.gust > 0 ? 'LIGHT' : 'NONE';
  let cell = null;
  if (wind.storm) {
    const dx = wind.storm.x - plane.pos.x, dz = wind.storm.z - plane.pos.z;
    const edge = Math.max(0, Math.hypot(dx, dz) - wind.storm.r);
    cell = { km: edge / 1000, brg: Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360), inside: wind.inStorm };
  }
  return { turb, cell, gustKt: Math.round(wind.gust * 1.94384) };
}

export function windReadout(wind) {
  const v = wind.base;
  const from = (Math.atan2(-v.x, v.z) * 180) / Math.PI;
  return { fromDeg: Math.round((from + 360) % 360), kt: Math.round(v.length() * 1.94384), gusting: wind.gusting, storm: wind.inStorm };
}
