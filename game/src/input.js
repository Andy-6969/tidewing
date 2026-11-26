// Keyboard and mouse to stick, rudder, throttle and switches.
//   W/S or ↑/↓ pitch (S pulls back) · A/D or ←/→ roll · Q/E rudder · Shift/Ctrl or wheel throttle
//   F flaps · G gear (Swift) · M mixture · Space brakes · B release (crate or water) · C camera
//   P pause · R restart
// Mouse flying: click the view to capture the pointer; moving the mouse moves the stick, which
// springs back to centre when you stop. Keys ease in over a tenth of a second so taps are gentle.
const keys = new Set();
const edge = new Set();
const stick = { x: 0, y: 0 };
let mouseActive = false, wheel = 0;

export function bindInput(canvas) {
  addEventListener('keydown', (e) => {
    if (!keys.has(e.code)) edge.add(e.code);
    keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('click', () => { if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); });
  document.addEventListener('pointerlockchange', () => { mouseActive = document.pointerLockElement === canvas; });
  addEventListener('mousemove', (e) => {
    if (!mouseActive) return;
    stick.x = Math.max(-1, Math.min(1, stick.x + e.movementX * 0.006));
    stick.y = Math.max(-1, Math.min(1, stick.y + e.movementY * 0.006));
  });
  addEventListener('mousedown', (e) => { if (mouseActive && e.button === 0) keys.add('MouseRelease'), edge.add('MouseRelease'); });
  addEventListener('mouseup', (e) => { if (e.button === 0) keys.delete('MouseRelease'); });
  addEventListener('wheel', (e) => { wheel += Math.sign(e.deltaY) * -0.05; }, { passive: true });
}

export function pressed(code) {
  if (edge.has(code)) { edge.delete(code); return true; }
  return false;
}

export function clearEdges() { edge.clear(); }

const held = (...codes) => codes.some((c) => keys.has(c));
const smooth = { pitch: 0, roll: 0, yaw: 0 };

// Reads the controls for this frame into ctl (which persists throttle and flaps).
export function readControls(ctl, plane, dt) {
  const k = 1 - Math.exp(-dt * 10);
  const kp = (held('KeyS', 'ArrowDown') ? 1 : 0) - (held('KeyW', 'ArrowUp') ? 1 : 0);
  const kr = (held('KeyD', 'ArrowRight') ? 1 : 0) - (held('KeyA', 'ArrowLeft') ? 1 : 0);
  const ky = (held('KeyE') ? 1 : 0) - (held('KeyQ') ? 1 : 0);
  smooth.pitch += (kp - smooth.pitch) * k;
  smooth.roll += (kr - smooth.roll) * k;
  smooth.yaw += (ky - smooth.yaw) * k;
  // the mouse stick re-centres on its own
  stick.x *= Math.exp(-dt * 2.2);
  stick.y *= Math.exp(-dt * 2.2);
  ctl.pitch = Math.max(-1, Math.min(1, smooth.pitch - stick.y));
  ctl.roll = Math.max(-1, Math.min(1, smooth.roll + stick.x));
  ctl.yaw = smooth.yaw;
  if (held('ShiftLeft', 'ShiftRight')) ctl.throttle = Math.min(1, ctl.throttle + dt * 0.6);
  if (held('ControlLeft', 'ControlRight')) ctl.throttle = Math.max(0, ctl.throttle - dt * 0.6);
  if (wheel) { ctl.throttle = Math.max(0, Math.min(1, ctl.throttle + wheel)); wheel = 0; }
  for (let i = 1; i <= 9; i++) if (pressed(`Digit${i}`)) ctl.throttle = i / 9;
  if (pressed('Digit0')) ctl.throttle = 0;
  if (pressed('KeyF')) plane.flaps = (plane.flaps + 1) % 3;
  if (pressed('KeyG') && plane.spec.retract && !plane.onGround) plane.gearDown = !plane.gearDown;
  if (pressed('KeyM')) plane.lean = !plane.lean;
  ctl.brake = held('Space');
  ctl.release = pressed('KeyB') || pressed('MouseRelease');
  return ctl;
}
