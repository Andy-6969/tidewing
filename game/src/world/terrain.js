// Builds the archipelago's ground and sea as three.js meshes from world/islands.js heightAt():
// a faceted low-poly heightfield coloured by height and slope (reef sand, beach, meadow, forest,
// rock, snow, volcanic ash), a translucent sea so the shallows glow turquoise over the reefs, and
// instanced forests and villages scattered where the ground suits them.
import * as THREE from 'three';
import { heightAt, ISLANDS, AIRFIELDS, WORLD_SIZE, fbm, runwayFrame } from './islands.js';

const GRID = 230;

const C = {
  reef: new THREE.Color(0x6fd3c4), deep: new THREE.Color(0x2a8fb0), sand: new THREE.Color(0xf0dca0),
  meadow: new THREE.Color(0x8cc45a), meadow2: new THREE.Color(0xa9d068), forest: new THREE.Color(0x4f8f3e),
  rock: new THREE.Color(0x9c8a74), snow: new THREE.Color(0xf6f7f8), ash: new THREE.Color(0x5b4c48), lava: new THREE.Color(0xe0532a),
};

function groundColor(x, z, h, slope, out) {
  const cinder = Math.hypot(x - ISLANDS[3].x, z - ISLANDS[3].z) < 1500;
  if (h < -14) return out.copy(C.deep).lerp(C.reef, Math.max(0, (h + 40) / 26));
  if (h < 1.5) return out.copy(C.reef).lerp(C.sand, Math.max(0, (h + 14) / 16));
  if (h < 7) return out.copy(C.sand);
  const n = fbm(x / 260, z / 260, 3);
  if (cinder && h > 120) return out.copy(C.ash).lerp(C.rock, n * 0.5);
  if (h > 520 && slope < 0.9) return out.copy(C.snow);
  if (slope > 0.75 || h > 430) return out.copy(C.rock).lerp(C.meadow, Math.max(0, 0.4 - slope * 0.3));
  if (n > 0.55 && h > 30) return out.copy(C.forest);
  return out.copy(C.meadow).lerp(C.meadow2, n);
}

export function buildTerrain(scene) {
  const size = WORLD_SIZE;
  const geo = new THREE.PlaneGeometry(size, size, GRID, GRID);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const e = size / GRID;
    const slope = Math.hypot(heightAt(x + e, z) - h, heightAt(x, z + e) - h) / e;
    groundColor(x, z, h, slope, col);
    colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  ground.receiveShadow = true;
  scene.add(ground);

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 4, size * 4, 1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshPhongMaterial({ color: 0x1f8fc4, transparent: true, opacity: 0.72, shininess: 90, specular: 0xbfe8ff }),
  );
  sea.position.y = 0;
  scene.add(sea);

  scatterForest(scene);
  scatterVillages(scene);
  return { ground, sea };
}

// mulberry32: a small seeded generator so every run plants the same forest
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// true near a runway, and along its approach corridors (so no tree stands in the glide path)
function nearRunway(x, z, pad) {
  return AIRFIELDS.some((f) => {
    const r = runwayFrame(f, x, z);
    const onPad = Math.abs(r.along) < f.length / 2 + pad && Math.abs(r.across) < f.width / 2 + pad * 0.5;
    const inCorridor = (f.corridor ?? 1700) > 0 && Math.abs(r.along) < f.length / 2 + 1700 && Math.abs(r.across) < 180;
    return onPad || inCorridor;
  });
}

function scatterForest(scene) {
  const trunk = new THREE.ConeGeometry(7, 22, 6);
  trunk.translate(0, 11, 0);
  const mat = new THREE.MeshLambertMaterial({ color: 0x3f7f35, flatShading: true });
  const max = 4200;
  const mesh = new THREE.InstancedMesh(trunk, mat, max);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const tint = new THREE.Color();
  let n = 0;
  const rand = seeded(1187);
  for (let i = 0; i < 30000 && n < max; i++) {
    const x = (rand() - 0.5) * 13000;
    const z = (rand() - 0.5) * 13000;
    const h = heightAt(x, z);
    if (h < 12 || h > 420) continue;
    if (fbm(x / 260, z / 260, 3) < 0.5) continue;
    if (nearRunway(x, z, 160)) continue;
    const k = 0.7 + ((i * 7919) % 100) / 160;
    p.set(x, h - 1, z);
    s.set(k, k * (0.9 + (i % 5) * 0.08), k);
    m.compose(p, q, s);
    mesh.setMatrixAt(n, m);
    mesh.setColorAt(n, tint.setHSL(0.27 + (i % 7) * 0.008, 0.5, 0.28 + (i % 4) * 0.03));
    n++;
  }
  mesh.count = n;
  scene.add(mesh);
}

function scatterVillages(scene) {
  const box = new THREE.BoxGeometry(14, 9, 18);
  box.translate(0, 4.5, 0);
  const roof = new THREE.ConeGeometry(13, 7, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 12.5, 0);
  const walls = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0xf3ece0 }), 400);
  const roofs = new THREE.InstancedMesh(roof, new THREE.MeshLambertMaterial({ color: 0xc8553d, flatShading: true }), 400);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const roofTint = [0xc8553d, 0x2f6c9c, 0xd9a13b, 0x8a4d3a].map((c) => new THREE.Color(c));
  let n = 0;
  for (const f of AIRFIELDS) {
    for (let i = 0; i < 70 && n < 400; i++) {
      const ang = i * 2.399 + f.x, r = 260 + (i % 9) * 55;
      const x = f.x + Math.cos(ang) * r, z = f.z + Math.sin(ang) * r;
      const h = heightAt(x, z);
      if (h < 4 || h > f.elev + 60 || nearRunway(x, z, 80)) continue;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      p.set(x, h - 0.5, z);
      m.compose(p, q, s);
      walls.setMatrixAt(n, m);
      roofs.setMatrixAt(n, m);
      roofs.setColorAt(n, roofTint[i % 4]);
      n++;
    }
  }
  walls.count = roofs.count = n;
  scene.add(walls, roofs);
}
