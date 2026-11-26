// The sea: a translucent sheet over the painted sea floor (so reefs glow turquoise and the deep
// stays navy), with a procedural ripple normal map that drifts with the wind and throws the sun's
// glitter back at the camera, and a soft white surf line where the sea meets each beach.
import * as THREE from 'three';
import { seeded } from './terrain.js';

function rippleNormals(size = 256) {
  // sum of a few travelling sines → height field → normals, tiled seamlessly
  const r = seeded(31);
  const waves = Array.from({ length: 7 }, () => ({ kx: Math.round(1 + r() * 6), ky: Math.round(-5 + r() * 10), ph: r() * 6.28, a: 0.4 + r() }));
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const w of waves) v += w.a * Math.sin(((w.kx * x + w.ky * y) / size) * Math.PI * 2 + w.ph);
    h[y * size + x] = v;
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = h[y * size + ((x + 1) % size)] - h[y * size + ((x - 1 + size) % size)];
    const dy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
    const n = new THREE.Vector3(-dx * 0.35, -dy * 0.35, 1).normalize();
    const k = (y * size + x) * 4;
    img.data[k] = (n.x * 0.5 + 0.5) * 255; img.data[k + 1] = (n.y * 0.5 + 0.5) * 255; img.data[k + 2] = (n.z * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1500, 1500);
  return t;
}

export function buildSea(scene, size) {
  const normalMap = rippleNormals();
  const mat = new THREE.MeshPhongMaterial({
    color: 0x1a86c0, transparent: true, opacity: 0.74, shininess: 140, specular: 0xfff6dc,
    normalMap, normalScale: new THREE.Vector2(0.32, 0.32),
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2), mat);
  sea.receiveShadow = true;
  scene.add(sea);
  return { mesh: sea, normalMap };
}

// Ripples drift downwind; call once a frame.
export function animateSea(sea, wind, dt) {
  sea.normalMap.offset.x += (wind.x * 0.0009 + 0.0012) * dt;
  sea.normalMap.offset.y += (wind.z * 0.0009 + 0.0007) * dt;
}
