// Runways you can read from a mile out: painted asphalt (threshold piano keys, runway numbers,
// touchdown zone bars, centreline), approach light bars, a four-light PAPI glide-slope indicator
// that turns red/white as you sink below or climb above 3 degrees, a windsock, a hangar and a tower.
import * as THREE from 'three';
import { AIRFIELDS } from './islands.js';

function runwayTexture(field) {
  const W = 128, L = Math.round((field.length / field.width) * 128);
  const c = document.createElement('canvas');
  c.width = W; c.height = Math.min(L, 4096);
  const g = c.getContext('2d');
  const sy = c.height / field.length; // px per metre along
  g.fillStyle = '#4a4d52'; g.fillRect(0, 0, W, c.height);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},0.05)`; g.fillRect(Math.random() * W, Math.random() * c.height, 3, 6); }
  g.fillStyle = '#f4f4f0';
  g.fillRect(4, 0, 3, c.height); g.fillRect(W - 7, 0, 3, c.height);
  const keyLen = 30 * sy;
  for (const end of [0, 1]) {
    const y0 = end ? c.height - 8 * sy - keyLen : 8 * sy;
    for (let k = 0; k < 8; k++) g.fillRect(12 + k * 14 + (k >= 4 ? 6 : 0), y0, 8, keyLen);
    // touchdown zone bars
    for (let b = 1; b <= 3; b++) {
      const yy = end ? c.height - (60 + b * 70) * sy : (60 + b * 70) * sy;
      g.fillRect(22, yy, 14, 22 * sy); g.fillRect(W - 36, yy, 14, 22 * sy);
    }
  }
  const num = String(Math.round(((field.heading + 180) % 360) / 10) || 36).padStart(2, '0');
  const rev = String(Math.round(field.heading / 10) || 36).padStart(2, '0');
  g.font = `bold ${Math.round(26 * sy)}px sans-serif`;
  g.textAlign = 'center';
  g.save(); g.translate(W / 2, 8 * sy + keyLen + 34 * sy); g.fillText(num, 0, 0); g.restore();
  g.save(); g.translate(W / 2, c.height - 8 * sy - keyLen - 34 * sy); g.rotate(Math.PI); g.fillText(rev, 0, 0); g.restore();
  for (let y = 90 * sy; y < c.height - 90 * sy; y += 50 * sy) g.fillRect(W / 2 - 2, y, 4, 28 * sy);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildAirfields(scene) {
  const out = [];
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  const lampGeo = new THREE.SphereGeometry(1.4, 6, 4);
  for (const f of AIRFIELDS) {
    const group = new THREE.Group();
    group.position.set(f.x, f.elev + 0.25, f.z);
    group.rotation.y = -(f.heading * Math.PI) / 180;
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(f.width, f.length).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ map: runwayTexture(f) }),
    );
    strip.receiveShadow = true;
    group.add(strip);
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(f.width * 2.6, f.length + 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9fbf6a }));
    apron.position.y = -0.15;
    group.add(apron);
    // approach light bars past each threshold (local -z is the runway heading)
    for (const dir of [1, -1]) {
      for (let k = 1; k <= 6; k++) {
        for (let j = -2; j <= 2; j++) {
          const lamp = new THREE.Mesh(lampGeo, lampMat);
          lamp.position.set(j * 3, 1, dir * (f.length / 2 + k * 30));
          group.add(lamp);
        }
      }
    }
    const papi = [];
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.position.set(-f.width / 2 - 10 - k * 4, 1, f.length / 2 - 90);
      group.add(m);
      papi.push(m);
    }
    const hangar = new THREE.Mesh(new THREE.BoxGeometry(40, 14, 30), new THREE.MeshLambertMaterial({ color: 0xd5d9de }));
    hangar.position.set(f.width / 2 + 60, 7, -f.length * 0.18);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 40, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9a3b2e }));
    roof.position.set(hangar.position.x, 14, hangar.position.z);
    roof.rotation.y = Math.PI / 2;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 26, 8), new THREE.MeshLambertMaterial({ color: 0xf0ede6 }));
    tower.position.set(f.width / 2 + 55, 13, f.length * 0.12);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(6, 5, 6, 8), new THREE.MeshLambertMaterial({ color: 0x2a5d7c, emissive: 0x10304a }));
    cab.position.set(tower.position.x, 29, tower.position.z);
    const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 9, 5), new THREE.MeshLambertMaterial({ color: 0xdddddd }));
    sockPole.position.set(-f.width / 2 - 25, 4.5, -f.length / 2 + 120);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(1.2, 6, 8, 1, true).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xff6a1a, side: THREE.DoubleSide }));
    sock.position.set(sockPole.position.x + 3, 8.6, sockPole.position.z);
    group.add(hangar, roof, tower, cab, sockPole, sock);
    scene.add(group);
    out.push({ field: f, group, papi, sock });
  }
  return out;
}

// PAPI: four lights, each white above its own slope and red below (2.5, 2.83, 3.17, 3.5 degrees).
const WHITE = new THREE.Color(0xffffff), RED = new THREE.Color(0xff2a2a);
export function updatePapi(fields, planePos) {
  for (const a of fields) {
    const f = a.field;
    const p = a.papi[0].getWorldPosition(new THREE.Vector3());
    const dist = Math.hypot(planePos.x - p.x, planePos.z - p.z);
    const angle = (Math.atan2(planePos.y - p.y, Math.max(dist, 1)) * 180) / Math.PI;
    a.papi.forEach((m, k) => m.material.color.copy(angle > 2.5 + k * 0.33 ? WHITE : RED));
    a.lastGlide = angle;
    void f;
  }
}

export function windsockToward(fields, wind) {
  const yaw = Math.atan2(wind.x, wind.z);
  for (const a of fields) a.sock.rotation.y = yaw - a.group.rotation.y + Math.PI / 2;
}
