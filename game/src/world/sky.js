// Sky in the same flat-painted style as the islands: a gradient dome from deep zenith blue to a
// warm haze at the horizon, a sun disc, the matching distance fog, and drifting cumulus built from
// soft painted puffs. Weather presets (clear, gusty, storm, dusk) recolour all of it at once.
import * as THREE from 'three';
import { seeded } from './terrain.js';

export const WEATHER = {
  clear: { top: 0x3f86d8, horizon: 0xcfe6f2, fog: 0xc4ddea, sun: 0xfff1c9, light: 1.0, clouds: 70, fogFar: 9000 },
  gusty: { top: 0x4c84c4, horizon: 0xd8e2e6, fog: 0xcdd9de, sun: 0xfff6dd, light: 0.95, clouds: 110, fogFar: 8200 },
  storm: { top: 0x4a5664, horizon: 0x9aa6ae, fog: 0x8f9aa2, sun: 0xd8dde0, light: 0.65, clouds: 170, fogFar: 5200 },
  dusk: { top: 0x3c4f9a, horizon: 0xf6b27a, fog: 0xe7b08a, sun: 0xffc27a, light: 0.85, clouds: 60, fogFar: 8400, sunPos: [-4200, 1100, -1800] },
};

function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = seeded(77);
  for (let i = 0; i < 9; i++) {
    const x = 30 + r() * 68, y = 40 + r() * 40, rad = 22 + r() * 22;
    const grd = g.createRadialGradient(x, y, 2, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.6, 'rgba(250,252,255,0.6)');
    grd.addColorStop(1, 'rgba(240,245,250,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildSky(scene, weatherKey = 'clear') {
  const w = WEATHER[weatherKey] || WEATHER.clear;
  const uniforms = { top: { value: new THREE.Color(w.top) }, horizon: { value: new THREE.Color(w.horizon) } };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(30000, 32, 16),
    new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vDir; void main(){ float t = pow(max(vDir.y,0.0), 0.55); gl_FragColor = vec4(mix(horizon, top, t), 1.0); }',
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);

  scene.fog = new THREE.Fog(w.fog, 1400, w.fogFar);
  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x5d7a3a, 0.9 * w.light);
  const sun = new THREE.DirectionalLight(w.sun, 2.1 * w.light);
  sun.position.set(...(w.sunPos || [-3000, 4200, 2200]));
  sun.userData.dir = sun.position.clone().normalize();
  // a tight shadow box that rides with the aircraft (see aimSun): crisp shadows where you look
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 1400 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  scene.add(hemi, sun, sun.target);

  const disc = new THREE.Mesh(new THREE.CircleGeometry(900, 24), new THREE.MeshBasicMaterial({ color: w.sun, fog: false }));
  disc.position.copy(sun.userData.dir).multiplyScalar(26000);
  disc.lookAt(0, 0, 0);
  scene.add(disc);

  const clouds = new THREE.Group();
  const mat = new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, fog: true, color: weatherKey === 'storm' ? 0xb8c0c8 : 0xffffff });
  const r = seeded(4242);
  for (let i = 0; i < w.clouds; i++) {
    const cx = (r() - 0.5) * 16000, cz = (r() - 0.5) * 16000, cy = 700 + r() * 500;
    const n = 3 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Sprite(mat);
      const size = 260 + r() * 320;
      s.scale.set(size * 1.6, size, 1);
      s.position.set(cx + (r() - 0.5) * 500, cy + r() * 90, cz + (r() - 0.5) * 300);
      clouds.add(s);
    }
  }
  scene.add(clouds);
  return { dome, sun, hemi, clouds, disc, weather: w, uniforms };
}

export function driftClouds(sky, wind, dt) {
  for (const s of sky.clouds.children) {
    s.position.x += wind.x * dt * 0.4;
    s.position.z += wind.z * dt * 0.4;
    if (s.position.x > 8000) s.position.x -= 16000;
    if (s.position.x < -8000) s.position.x += 16000;
  }
}

export function followCamera(sky, camera) {
  sky.dome.position.copy(camera.position);
}

// Centre the sun's shadow box on a point (the aircraft, or what the camera looks at).
export function aimSun(sky, at) {
  sky.sun.target.position.copy(at);
  sky.sun.position.copy(at).addScaledVector(sky.sun.userData.dir, 700);
  sky.sun.target.updateMatrixWorld();
}
