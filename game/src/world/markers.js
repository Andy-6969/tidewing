// Mission objects in the 3D world: glowing numbered rings (the next one pulses, passed ones fade),
// drop-zone circles with flags, burning fires with smoke columns, survey beacons, the rescue raft,
// the scoop zone on the water, and the crates you drop under their parachutes.
import * as THREE from 'three';
import { groundY } from '../missions/objectives.js';

function numberSprite(text, color = '#ffcf6b') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.font = '900 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(text, 64, 34);
  g.fillStyle = color; g.fillText(text, 64, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, fog: false }));
  s.scale.set(28, 14, 1);
  return s;
}

export function buildMarkers(scene, sortie) {
  const group = new THREE.Group();
  scene.add(group);
  const out = { group, rings: [], fires: [], marks: [], drops: [], crates: [], rescue: null, scoop: null };
  // toneMapped off so the signal orange stays orange under the ACES curve
  const ringMat = () => new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.95, fog: false, toneMapped: false });
  for (const step of sortie.steps) {
    if (step.type === 'rings') {
      step.rings.forEach((r, i) => {
        const g = new THREE.Group();
        const torus = new THREE.Mesh(new THREE.TorusGeometry(r.r, 2.8, 10, 48), ringMat());
        const inner = new THREE.Mesh(new THREE.TorusGeometry(r.r * 0.35, 0.5, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.5, fog: false }));
        g.add(torus, inner);
        const n = numberSprite(String(i + 1));
        n.position.y = r.r + 12;
        g.add(n);
        g.position.set(r.x, r.y, r.z);
        g.lookAt(r.x + r.nx, r.y, r.z + r.nz);
        group.add(g);
        out.rings.push({ step, i, g, torus });
      });
    }
    if (step.type === 'drop') {
      for (const t of step.targets) {
        const gy = groundY(t.x, t.z) + 0.6;
        const disc = new THREE.Mesh(new THREE.RingGeometry(t.r * 0.82, t.r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
        const bull = new THREE.Mesh(new THREE.CircleGeometry(t.r * 0.3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff4b2a, transparent: true, opacity: 0.85 }));
        disc.position.set(t.x, gy, t.z); bull.position.set(t.x, gy + 0.1, t.z);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 16, 5), new THREE.MeshLambertMaterial({ color: 0xffffff }));
        pole.position.set(t.x + t.r, gy + 8, t.z);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshLambertMaterial({ color: 0xff4b2a, side: THREE.DoubleSide }));
        flag.position.set(t.x + t.r + 4, gy + 13.5, t.z);
        group.add(disc, bull, pole, flag);
        out.drops.push({ t, disc });
      }
    }
    if (step.type === 'douse') {
      for (const f of step.fires) {
        const gy = groundY(f.x, f.z);
        const glowM = new THREE.Mesh(new THREE.CircleGeometry(38, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0.75 }));
        glowM.position.set(f.x, gy + 1, f.z);
        const scorch = new THREE.Mesh(new THREE.CircleGeometry(60, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a201c, transparent: true, opacity: 0.6 }));
        scorch.position.set(f.x, gy + 0.6, f.z);
        group.add(scorch, glowM);
        out.fires.push({ f, glow: glowM, gy });
      }
    }
    if (step.type === 'photo') {
      for (const m of step.marks) {
        const gy = groundY(m.x, m.z);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 30, 6), new THREE.MeshLambertMaterial({ color: 0xf4f1e8 }));
        pole.position.set(m.x, gy + 15, m.z);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 8), new THREE.MeshBasicMaterial({ color: 0x5fe0ff, fog: false }));
        lamp.position.set(m.x, gy + 33, m.z);
        const label = numberSprite(m.name, '#9fefff');
        label.scale.set(44, 22, 1);
        label.position.set(m.x, gy + 52, m.z);
        group.add(pole, lamp, label);
        out.marks.push({ m, lamp });
      }
    }
    if (step.type === 'pickup' && !out.rescue) {
      const s = step.spot;
      const raft = new THREE.Mesh(new THREE.TorusGeometry(3, 1.2, 6, 14).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xff7a1a }));
      raft.position.set(s.x, 0.6, s.z);
      const zone = new THREE.Mesh(new THREE.RingGeometry(s.r * 0.94, s.r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
      zone.position.set(s.x, 0.4, s.z);
      group.add(raft, zone);
      out.rescue = { s, raft };
    }
    if (step.type === 'scoop' && !out.scoop) {
      const a = step.area;
      const zone = new THREE.Mesh(new THREE.RingGeometry(a.r - 8, a.r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      zone.position.set(a.x, 0.4, a.z);
      group.add(zone);
      out.scoop = zone;
    }
  }
  return out;
}

const crateGeo = new THREE.BoxGeometry(1.6, 1.2, 1.6);
const crateMat = new THREE.MeshLambertMaterial({ color: 0xc0873a });
const chuteGeo = new THREE.SphereGeometry(4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const chuteMat = new THREE.MeshLambertMaterial({ color: 0xf4f1e8, side: THREE.DoubleSide });

// Per-frame: highlight the next ring, fade done ones, keep crate meshes on the sim's crates.
export function updateMarkers(markers, sortie, now) {
  const step = sortie.steps[sortie.index];
  for (const r of markers.rings) {
    const active = r.step === step && r.i === sortie.state.ring;
    const done = sortie.steps.indexOf(r.step) < sortie.index || (r.step === step && r.i < sortie.state.ring);
    r.torus.material.color.set(active ? 0xff9a1a : done ? 0x6fe08a : 0xff5a1a);
    r.torus.material.opacity = done ? 0.25 : active ? 0.85 + 0.15 * Math.sin(now * 0.008) : 0.8;
    const s = active ? 1 + 0.04 * Math.sin(now * 0.008) : 1;
    r.g.scale.set(s, s, s);
  }
  for (const f of markers.fires) f.glow.material.opacity = f.f.out ? 0 : 0.6 + 0.25 * Math.sin(now * 0.013 + f.f.x);
  for (const m of markers.marks) m.lamp.material.color.set(m.m.shot ? 0x46d36b : 0x5fe0ff);
  const crates = sortie.state.crates || [];
  while (markers.crates.length < crates.length) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(crateGeo, crateMat);
    const chute = new THREE.Mesh(chuteGeo, chuteMat);
    chute.position.y = 7;
    g.add(box, chute);
    markers.group.add(g);
    markers.crates.push({ g, chute });
  }
  crates.forEach((c, i) => {
    const m = markers.crates[i];
    m.g.position.copy(c.pos);
    m.chute.visible = c.chute && !c.landed;
  });
}

// Mini-map marks for whatever the mission still has to do.
export function mapMarks(sortie) {
  const marks = [];
  sortie.steps.forEach((step, si) => {
    const past = si < sortie.index, cur = si === sortie.index;
    if (step.type === 'rings') step.rings.forEach((r, i) => marks.push({ x: r.x, z: r.z, kind: 'ring', done: past || (cur && i < sortie.state.ring), active: cur && i === sortie.state.ring, label: `${i + 1}` }));
    if (step.type === 'drop') step.targets.forEach((t, i) => marks.push({ x: t.x, z: t.z, kind: 'drop', done: past || (cur && i < sortie.state.hits), active: cur && i === sortie.state.hits, label: 'DROP' }));
    if (step.type === 'douse') step.fires.forEach((f) => marks.push({ x: f.x, z: f.z, kind: 'fire', done: f.out, active: cur && !f.out, label: 'FIRE' }));
    if (step.type === 'photo') step.marks.forEach((m) => marks.push({ x: m.x, z: m.z, kind: 'photo', done: m.shot, active: cur && !m.shot, label: m.name }));
    if (step.type === 'pickup') marks.push({ x: step.spot.x, z: step.spot.z, kind: 'rescue', done: past, active: cur, label: 'RESCUE' });
    if (step.type === 'scoop') marks.push({ x: step.area.x, z: step.area.z, kind: 'rescue', done: past, active: cur, label: 'SCOOP' });
  });
  return marks;
}
