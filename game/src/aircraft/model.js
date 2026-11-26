// Builds each aircraft from parts so it reads as a machine, not a dart: lathe-turned fuselage
// with a cowling and spinner, a three-blade prop that blurs into a disc at power, wings with
// dihedral and moving ailerons and flaps, struts, a tailplane with a live elevator and rudder,
// wheels or floats, a glazed canopy, cheat-line stripes and red/green navigation lights.
// Local axes: -z is the nose, +x the right wing, +y the canopy.
import * as THREE from 'three';

function lambert(color, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}

function fuselage(spec) {
  const long = spec.layout === 'lowwing' ? 7.2 : 7.8;
  const pts = [];
  const prof = [[0, 0.15], [0.05, 0.62], [0.16, 0.74], [0.35, 0.72], [0.6, 0.48], [0.85, 0.24], [1, 0.12]];
  for (const [t, r] of prof) pts.push(new THREE.Vector2(r, t * long));
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.rotateX(Math.PI / 2); // lathe runs along +y; turn it so t=0 (the nose) leads and the tail trails at +z
  geo.translate(0, 0, -2.3);
  geo.scale(1, 1.08, 1);
  return geo;
}

export function buildAircraft(spec) {
  const c = spec.colors;
  const root = new THREE.Group();
  const body = new THREE.Mesh(fuselage(spec), lambert(c.body));
  body.castShadow = true;
  root.add(body);

  // cheat line along each flank
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 5.2), lambert(c.trim));
  stripe.position.set(0, 0.05, -0.9);
  root.add(stripe);

  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 1.1, 10).rotateX(Math.PI / 2), lambert(c.trim));
  cowl.position.set(0, 0, -1.9);
  root.add(cowl);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.6, 10).rotateX(-Math.PI / 2), lambert(0xe9e9e9));
  spinner.position.set(0, 0, -2.75);
  root.add(spinner);

  const prop = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.05), lambert(0x2b2b2b));
    blade.position.y = 0.55;
    const arm = new THREE.Group();
    arm.rotation.z = (k * Math.PI * 2) / 3;
    arm.add(blade);
    prop.add(arm);
  }
  prop.position.set(0, 0, -2.6);
  root.add(prop);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), new THREE.MeshBasicMaterial({ color: 0x777777, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
  disc.position.copy(prop.position);
  root.add(disc);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x7fb8d8, shininess: 120, specular: 0xffffff, transparent: true, opacity: 0.85 }));
  canopy.scale.set(1, 0.85, 1.9);
  canopy.position.set(0, 0.55, -0.55);
  root.add(canopy);

  // wings: high wing sits on the cabin roof, low wing under the belly
  const span = spec.layout === 'lowwing' ? 8.6 : spec.layout === 'amphibian' ? 13.5 : 11;
  const chord = spec.layout === 'lowwing' ? 1.45 : 1.6;
  const wingY = spec.layout === 'lowwing' ? -0.45 : 0.95;
  const surfaces = { ailerons: [], flaps: [] };
  for (const side of [-1, 1]) {
    const half = new THREE.Group();
    half.position.set(side * 0.4, wingY, -0.4);
    half.rotation.z = side * (spec.layout === 'lowwing' ? 0.09 : 0.03);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(span / 2, 0.16, chord), lambert(c.wing));
    panel.position.x = side * span / 4;
    panel.castShadow = true;
    half.add(panel);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, chord * 0.9), lambert(c.trim));
    tip.position.x = side * (span / 2 - 0.2);
    half.add(tip);
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff2020 : 0x20ff50 }));
    nav.position.set(side * (span / 2 + 0.06), 0, -chord / 2 + 0.2);
    half.add(nav);
    const ail = new THREE.Group();
    ail.position.set(side * span * 0.36, 0, chord / 2);
    const ailMesh = new THREE.Mesh(new THREE.BoxGeometry(span * 0.2, 0.08, 0.38), lambert(c.trim));
    ailMesh.position.z = 0.19;
    ail.add(ailMesh);
    half.add(ail);
    surfaces.ailerons.push({ pivot: ail, side });
    const flap = new THREE.Group();
    flap.position.set(side * span * 0.14, 0, chord / 2);
    const flapMesh = new THREE.Mesh(new THREE.BoxGeometry(span * 0.18, 0.08, 0.38), lambert(0xd8d4c8));
    flapMesh.position.z = 0.19;
    flap.add(flapMesh);
    half.add(flap);
    surfaces.flaps.push(flap);
    root.add(half);
    if (spec.layout !== 'lowwing') {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), lambert(0x9a9a9a));
      strut.position.set(side * 1.5, 0.1, -0.3);
      strut.rotation.z = side * 0.92;
      root.add(strut);
    }
  }

  // tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.3, 5.9);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.9), lambert(c.wing));
  tail.add(stab);
  const elevator = new THREE.Group();
  elevator.position.z = 0.45;
  const elevMesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.07, 0.45), lambert(c.trim));
  elevMesh.position.z = 0.22;
  elevator.add(elevMesh);
  tail.add(elevator);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 1.2), lambert(c.body));
  fin.position.set(0, 0.85, -0.1);
  fin.rotation.x = -0.25;
  tail.add(fin);
  const rudder = new THREE.Group();
  rudder.position.set(0, 0.85, 0.45);
  const rudMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 0.5), lambert(c.trim));
  rudMesh.position.z = 0.25;
  rudder.add(rudMesh);
  tail.add(rudder);
  root.add(tail);
  surfaces.elevator = elevator;
  surfaces.rudder = rudder;

  // undercarriage
  const gear = [];
  if (spec.layout === 'amphibian') {
    for (const side of [-1, 1]) {
      const fl = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 4.6, 4, 8).rotateX(Math.PI / 2), lambert(c.trim));
      fl.position.set(side * 1.45, -1.45, -0.2);
      root.add(fl);
      for (const zz of [-1.2, 0.9]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 5), lambert(0x8a8a8a));
        leg.position.set(side * 1.1, -0.8, zz);
        leg.rotation.z = side * 0.45;
        root.add(leg);
      }
    }
  } else {
    // the main gear hangs from a pivot so the Swift can fold it up into the wing
    for (const [x, z] of [[-1.2, -0.6], [1.2, -0.6], [0, 5.2]]) {
      const holder = new THREE.Group();
      holder.position.set(x * 0.55, -0.15, z);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(z > 0 ? 0.16 : 0.32, z > 0 ? 0.16 : 0.32, 0.18, 10).rotateZ(Math.PI / 2), lambert(0x222222));
      wheel.position.set(x * 0.45, z > 0 ? 0 : -0.85, 0);
      holder.add(wheel);
      if (z < 0) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.16), lambert(0x8a8a8a));
        leg.position.set(x * 0.15, -0.4, 0);
        leg.rotation.z = x > 0 ? 0.5 : -0.5;
        holder.add(leg);
      }
      holder.userData.side = x === 0 ? 0 : Math.sign(x);
      gear.push(holder);
      root.add(holder);
    }
  }
  root.traverse((o) => { if (o.isMesh && o !== disc && o !== canopy) o.castShadow = true; });
  root.userData = { prop, disc, surfaces, gear, gearPos: 1 };
  return root;
}

// Moves the control surfaces with the stick and spins the prop with the throttle.
export function animateAircraft(mesh, plane, ctl, dt) {
  const { prop, disc, surfaces } = mesh.userData;
  const rpm = plane.engineOn && plane.fuel > 0 ? 0.25 + plane.throttle * 0.75 : 0.02;
  prop.rotation.z += rpm * 70 * dt;
  disc.material.opacity = Math.min(0.35, rpm * 0.4);
  for (const a of surfaces.ailerons) a.pivot.rotation.x = ctl.roll * 0.45 * a.side;
  for (const f of surfaces.flaps) f.rotation.x = plane.flaps * 0.32;
  surfaces.elevator.rotation.x = -ctl.pitch * 0.45;
  surfaces.rudder.rotation.y = -ctl.yaw * 0.5;
  // gear swings up over about two seconds: mains fold inward, the nose wheel tucks back
  const u = mesh.userData;
  u.gearPos += ((plane.gearDown ? 1 : 0) - u.gearPos) * Math.min(1, dt * 2.2);
  for (const h of u.gear) {
    if (h.userData.side) h.rotation.z = h.userData.side * (1 - u.gearPos) * 1.45;
    else h.rotation.x = (1 - u.gearPos) * 1.4;
  }
}
