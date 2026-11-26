// Pooled billboard particles: exhaust and damage smoke, wingtip vapour in hard pulls, brush-fire
// flames and smoke columns, the water curtain from the Pelican's tank, spray when skimming the
// sea, touchdown tyre smoke, ring sparkles and the crash fireball.
import * as THREE from 'three';

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

const PRESETS = {
  smoke: { color: 0x8a8a8a, size: [3, 14], life: 2.2, rise: 2, drag: 0.6, alpha: 0.5 },
  darksmoke: { color: 0x2c2826, size: [8, 40], life: 6, rise: 9, drag: 0.3, alpha: 0.55 },
  flame: { color: 0xff7a1a, size: [16, 6], life: 1.1, rise: 12, drag: 0.4, alpha: 0.95, additive: true },
  spray: { color: 0xe8fbff, size: [2, 9], life: 0.9, rise: -6, drag: 1.2, alpha: 0.7 },
  water: { color: 0xd8f4ff, size: [5, 22], life: 2.4, rise: -12, drag: 0.8, alpha: 0.6 },
  tyre: { color: 0xdedede, size: [2, 10], life: 1.6, rise: 1, drag: 1.5, alpha: 0.6 },
  spark: { color: 0xffd36b, size: [3, 0.5], life: 0.8, rise: 0, drag: 0.5, alpha: 1, additive: true },
  vapour: { color: 0xffffff, size: [0.8, 2.5], life: 0.5, rise: 0, drag: 0.2, alpha: 0.5 },
  fireball: { color: 0xff9a3a, size: [12, 40], life: 1.6, rise: 6, drag: 1, alpha: 0.95, additive: true },
};

export function createParticles(scene, max = 1600) {
  const tex = softDot();
  const mats = {};
  for (const [k, p] of Object.entries(PRESETS)) mats[k] = new THREE.SpriteMaterial({ map: tex, color: p.color, transparent: true, depthWrite: false, blending: p.additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const pool = [];
  for (let i = 0; i < max; i++) {
    const s = new THREE.Sprite(mats.smoke);
    s.visible = false;
    scene.add(s);
    pool.push({ s, alive: false, age: 0, life: 1, vel: new THREE.Vector3(), kind: 'smoke' });
  }
  return { pool, mats, next: 0 };
}

export function emit(ps, kind, pos, vel, n = 1, spread = 1) {
  const pre = PRESETS[kind];
  for (let k = 0; k < n; k++) {
    const p = ps.pool[ps.next];
    ps.next = (ps.next + 1) % ps.pool.length;
    p.alive = true; p.age = 0; p.kind = kind;
    p.life = pre.life * (0.7 + Math.random() * 0.6);
    p.s.material = ps.mats[kind];
    p.s.visible = true;
    p.s.position.set(pos.x + (Math.random() - 0.5) * spread, pos.y + (Math.random() - 0.5) * spread, pos.z + (Math.random() - 0.5) * spread);
    p.vel.set(vel.x + (Math.random() - 0.5) * spread * 2, vel.y + (Math.random() - 0.5) * spread * 2, vel.z + (Math.random() - 0.5) * spread * 2);
  }
}

export function stepParticles(ps, dt) {
  for (const p of ps.pool) {
    if (!p.alive) continue;
    const pre = PRESETS[p.kind];
    p.age += dt;
    if (p.age >= p.life) { p.alive = false; p.s.visible = false; continue; }
    const t = p.age / p.life;
    p.vel.multiplyScalar(1 - pre.drag * dt);
    p.vel.y += pre.rise * dt;
    p.s.position.addScaledVector(p.vel, dt);
    const size = pre.size[0] + (pre.size[1] - pre.size[0]) * t;
    p.s.scale.set(size, size, 1);
    p.s.material.opacity = pre.alpha; // shared material: fade by shrinking alpha through scale instead
    if (t > 0.6) p.s.scale.multiplyScalar(1 - (t - 0.6) * 1.2);
  }
}

// Ambient emitters that run every frame from the world state.
export function emitWorld(ps, sortie, markers, dt) {
  const p = sortie.plane;
  if (markers) {
    for (const f of markers.fires) {
      if (f.f.out) { if (Math.random() < dt * 6) emit(ps, 'smoke', { x: f.f.x, y: f.gy + 4, z: f.f.z }, { x: 0, y: 5, z: 0 }, 1, 12); continue; }
      if (Math.random() < dt * 60) emit(ps, 'flame', { x: f.f.x, y: f.gy + 4, z: f.f.z }, { x: 0, y: 7, z: 0 }, 1, 34);
      if (Math.random() < dt * 14) emit(ps, 'darksmoke', { x: f.f.x, y: f.gy + 18, z: f.f.z }, { x: sortie.wind.base.x, y: 9, z: sortie.wind.base.z }, 1, 20);
    }
    if (markers.rescue && Math.random() < dt * 6) emit(ps, 'smoke', { x: markers.rescue.s.x, y: 2, z: markers.rescue.s.z }, { x: 0, y: 6, z: 0 }, 1, 2);
  }
  if (p.crashed) { if (Math.random() < dt * 10) emit(ps, 'darksmoke', p.pos, { x: 0, y: 6, z: 0 }, 1, 4); return; }
  if (p.damage > 0.25 && Math.random() < dt * 25 * p.damage) emit(ps, 'smoke', p.pos, p.vel.clone().multiplyScalar(0.3), 1, 0.6);
  if (p.gLoad > 2.3 && !p.onGround && Math.random() < dt * 40) emit(ps, 'vapour', p.pos, p.vel.clone().multiplyScalar(0.9), 1, 5);
  if (p.onGround && sortie.plane.agl !== undefined && p.airspeed > 12 && p.pos.y < 3 && Math.random() < dt * 50) emit(ps, 'spray', p.pos, { x: -p.vel.x * 0.2, y: 4, z: -p.vel.z * 0.2 }, 2, 2);
}
