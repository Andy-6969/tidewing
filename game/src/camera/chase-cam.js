// Cameras that never fight the pilot. Chase: sits behind and above along the flight path (not the
// nose, so a stall or a sideslip shows the aircraft's real attitude), lags on a critically damped
// spring, banks gently with the horizon, widens the field of view with speed and never dips under
// the ground. Cockpit: the pilot's eye just above the panel. Orbit: the crash and debrief view.
import * as THREE from 'three';
import { heightAt } from '../world/islands.js';

const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _want = new THREE.Vector3(), _look = new THREE.Vector3(), _dir = new THREE.Vector3();

export const CAMERA_MODES = ['chase', 'far', 'cockpit'];

export function createChaseCam(camera) {
  return { camera, mode: 'chase', pos: new THREE.Vector3(), look: new THREE.Vector3(), ready: false, roll: 0, orbit: 0, shake: 0 };
}

export function snapCam(cam, plane) {
  cam.ready = false;
  updateCam(cam, plane, 1 / 60);
}

export function updateCam(cam, plane, dt) {
  const camera = cam.camera;
  _f.set(0, 0, -1).applyQuaternion(plane.quat);
  _u.set(0, 1, 0).applyQuaternion(plane.quat);
  if (plane.crashed) {
    cam.orbit += dt * 0.25;
    _want.set(plane.pos.x + Math.cos(cam.orbit) * 60, plane.pos.y + 28, plane.pos.z + Math.sin(cam.orbit) * 60);
    cam.pos.lerp(_want, 1 - Math.exp(-dt * 2));
    camera.position.copy(cam.pos);
    camera.lookAt(plane.pos);
    return;
  }
  if (cam.mode === 'cockpit') {
    camera.position.copy(plane.pos).addScaledVector(_u, 1.25).addScaledVector(_f, -0.3);
    camera.up.copy(_u);
    camera.lookAt(_look.copy(camera.position).addScaledVector(_f, 50).addScaledVector(_u, -3));
    camera.fov = 72;
    camera.updateProjectionMatrix();
    return;
  }
  const far = cam.mode === 'far';
  // follow the direction of travel once moving, the nose while slow on the ground
  const speed = plane.vel.length();
  _dir.copy(speed > 8 ? plane.vel : _f).normalize();
  _dir.lerp(_f, 0.35).normalize();
  const back = far ? 34 : 18, up = far ? 9 : 5.6;
  _want.copy(plane.pos).addScaledVector(_dir, -back);
  _want.y += up;
  const ground = Math.max(0, heightAt(_want.x, _want.z)) + 2.5;
  if (_want.y < ground) _want.y = ground;
  if (!cam.ready) { cam.pos.copy(_want); cam.look.copy(plane.pos); cam.ready = true; }
  const k = 1 - Math.exp(-dt * (far ? 4 : 6.5));
  cam.pos.lerp(_want, k);
  _look.copy(plane.pos).addScaledVector(_dir, 26);
  _look.y += 1.5;
  cam.look.lerp(_look, 1 - Math.exp(-dt * 10));
  camera.position.copy(cam.pos);
  if (cam.shake > 0) {
    camera.position.x += (Math.random() - 0.5) * cam.shake;
    camera.position.y += (Math.random() - 0.5) * cam.shake;
    cam.shake = Math.max(0, cam.shake - dt * 2.5);
  }
  // a third of the aircraft's bank, so the horizon tilts but never swings
  cam.roll += (plane.bank * 0.33 - cam.roll) * (1 - Math.exp(-dt * 3));
  camera.up.set(Math.sin(cam.roll) * Math.cos(plane.heading), Math.cos(cam.roll), Math.sin(cam.roll) * Math.sin(plane.heading));
  camera.lookAt(cam.look);
  const fov = 62 + Math.min(14, Math.max(0, (speed - 30) * 0.18));
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 2));
  camera.updateProjectionMatrix();
}
