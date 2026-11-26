// The lit instrument panel along the bottom of the screen: six round gauges with bezels, painted
// dials and needles (airspeed with its white flap arc, green arc and red line; attitude ball;
// altimeter with hundreds and thousands hands; vertical speed; fuel; RPM), then the throttle
// quadrant, flap notches, airframe and water-tank bars, the mixture switch with its live burn and
// the gear lights. Drawn on the HUD canvas every frame.
import { burnRate, endurance } from '../sim/flight-model.js';

const AMBER = '#ffcf6b', WHITE = '#f4f1e8', RED = '#ff4b3a', GREEN = '#46d36b';

function bezel(g, x, y, r, label) {
  const grd = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r * 1.15);
  grd.addColorStop(0, '#59606a'); grd.addColorStop(1, '#16191e');
  g.fillStyle = grd;
  g.beginPath(); g.arc(x, y, r + 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0b0e12';
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  // panel lighting: a warm glow from the top of the dial
  const glow = g.createRadialGradient(x, y - r * 0.6, 2, x, y - r * 0.2, r * 1.1);
  glow.addColorStop(0, 'rgba(255,190,90,0.20)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = AMBER; g.font = 'bold 10px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(label, x, y + r * 0.62);
}

function ticks(g, x, y, r, from, to, n, major, labels) {
  g.strokeStyle = WHITE; g.fillStyle = WHITE; g.font = '9px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    const big = i % major === 0;
    g.lineWidth = big ? 2 : 1;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r * (big ? 0.78 : 0.86), y + Math.sin(a) * r * (big ? 0.78 : 0.86));
    g.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    g.stroke();
    if (big && labels) g.fillText(labels(i / major), x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
  }
  g.textBaseline = 'alphabetic';
}

function arc(g, x, y, r, a0, a1, color, w = 5) {
  g.strokeStyle = color; g.lineWidth = w;
  g.beginPath(); g.arc(x, y, r * 0.9, a0, a1); g.stroke();
}

function needle(g, x, y, r, a, color = WHITE, len = 0.82, w = 3) {
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.12, y - Math.sin(a) * r * 0.12); g.lineTo(x + Math.cos(a) * r * len, y + Math.sin(a) * r * len); g.stroke();
  g.fillStyle = '#333'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
  g.lineCap = 'butt';
}

const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25; // 270-degree dial sweep

function airspeedGauge(g, x, y, r, kt, spec) {
  bezel(g, x, y, r, 'KNOTS');
  const max = spec.vne * 1.94384 * 1.15;
  const ang = (v) => A0 + (A1 - A0) * Math.min(1, v / max);
  const vs = spec.stallKt;
  arc(g, x, y, r, ang(vs * 0.9), ang(vs * 1.6), WHITE, 3);
  arc(g, x, y, r, ang(vs * 1.1), ang(spec.vne * 1.94384 * 0.85), GREEN);
  arc(g, x, y, r, ang(spec.vne * 1.94384 * 0.85), ang(spec.vne * 1.94384), AMBER);
  arc(g, x, y, r, ang(spec.vne * 1.94384), ang(spec.vne * 1.94384) + 0.04, RED, 7);
  ticks(g, x, y, r, A0, A1, 20, 4, (i) => Math.round((max * i) / 5 / 10) * 10);
  needle(g, x, y, r, ang(kt));
}

function attitudeGauge(g, x, y, r, pitch, bank) {
  g.save();
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
  g.translate(x, y); g.rotate(-bank);
  const off = Math.max(-r, Math.min(r, (pitch * 180) / Math.PI * 2.2));
  g.fillStyle = '#3d8fd6'; g.fillRect(-r * 2, -r * 2 + off, r * 4, r * 2);
  g.fillStyle = '#8a5a2b'; g.fillRect(-r * 2, off, r * 4, r * 2);
  g.strokeStyle = WHITE; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-r * 2, off); g.lineTo(r * 2, off); g.stroke();
  g.lineWidth = 1.2;
  for (const p of [-20, -10, 10, 20]) { const yy = off - p * 2.2; const w = Math.abs(p) === 10 ? 14 : 22; g.beginPath(); g.moveTo(-w, yy); g.lineTo(w, yy); g.stroke(); }
  g.restore();
  g.strokeStyle = AMBER; g.lineWidth = 4;
  g.beginPath(); g.moveTo(x - r * 0.55, y); g.lineTo(x - r * 0.18, y); g.lineTo(x - r * 0.1, y + 7); g.moveTo(x + r * 0.55, y); g.lineTo(x + r * 0.18, y); g.lineTo(x + r * 0.1, y + 7); g.stroke();
  g.fillStyle = AMBER; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
  // bezel ring drawn over the ball
  g.strokeStyle = '#2a2f36'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, r + 2, 0, Math.PI * 2); g.stroke();
  for (const b of [-60, -30, -20, -10, 0, 10, 20, 30, 60]) {
    const a = -Math.PI / 2 + (b * Math.PI) / 180;
    g.strokeStyle = WHITE; g.lineWidth = b === 0 ? 3 : 1.5;
    g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke();
  }
  const ba = -Math.PI / 2 + bank;
  g.fillStyle = AMBER; g.beginPath();
  g.moveTo(x + Math.cos(ba) * r * 0.84, y + Math.sin(ba) * r * 0.84);
  g.lineTo(x + Math.cos(ba + 0.08) * r * 0.7, y + Math.sin(ba + 0.08) * r * 0.7);
  g.lineTo(x + Math.cos(ba - 0.08) * r * 0.7, y + Math.sin(ba - 0.08) * r * 0.7);
  g.fill();
}

function altimeterGauge(g, x, y, r, ft) {
  bezel(g, x, y, r, 'ALT FT');
  ticks(g, x, y, r, -Math.PI / 2, Math.PI * 1.5, 50, 5, (i) => (i < 10 ? i : ''));
  needle(g, x, y, r, -Math.PI / 2 + ((ft % 10000) / 10000) * Math.PI * 2, AMBER, 0.5, 5);
  needle(g, x, y, r, -Math.PI / 2 + ((ft % 1000) / 1000) * Math.PI * 2, WHITE, 0.85, 2.5);
}

function vsiGauge(g, x, y, r, fpm) {
  bezel(g, x, y, r, 'VS ×100');
  const ang = (v) => Math.PI + (Math.max(-2000, Math.min(2000, v)) / 2000) * Math.PI * 0.85;
  ticks(g, x, y, r, Math.PI - Math.PI * 0.85, Math.PI + Math.PI * 0.85, 20, 5, (i) => Math.abs(20 - i * 10));
  needle(g, x, y, r, ang(fpm), fpm < -800 ? RED : WHITE);
}

function barGauge(g, x, y, r, label, frac, color, text) {
  bezel(g, x, y, r, label);
  const a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
  g.strokeStyle = '#2b3038'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, r * 0.72, a0, a1); g.stroke();
  g.strokeStyle = color; g.beginPath(); g.arc(x, y, r * 0.72, a0, a0 + (a1 - a0) * Math.max(0, Math.min(1, frac))); g.stroke();
  g.fillStyle = WHITE; g.font = 'bold 15px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(text, x, y + 5);
}

// Draws the whole panel; box = { x, y, w, h } in canvas pixels.
export function drawInstrumentPanel(g, box, plane, info) {
  const { x, y, w, h } = box;
  const grd = g.createLinearGradient(0, y, 0, y + h);
  grd.addColorStop(0, 'rgba(32,36,42,0.94)'); grd.addColorStop(1, 'rgba(14,16,20,0.97)');
  g.fillStyle = grd;
  g.beginPath(); g.roundRect(x, y, w, h, [18, 18, 0, 0]); g.fill();
  g.strokeStyle = 'rgba(255,207,107,0.35)'; g.lineWidth = 1.5; g.stroke();
  const r = Math.min(52, h * 0.37);
  const cy = y + h * 0.5;
  const gap = r * 2 + 24;
  const x0 = x + 26 + r;
  const kt = plane.airspeed * 1.94384, ft = plane.pos.y * 3.28084, fpm = plane.vel.y * 196.85;
  airspeedGauge(g, x0, cy, r, kt, info.spec);
  attitudeGauge(g, x0 + gap, cy, r, plane.pitch, plane.bank);
  altimeterGauge(g, x0 + gap * 2, cy, r, ft);
  vsiGauge(g, x0 + gap * 3, cy, r, fpm);
  const fuelFrac = plane.fuel / plane.spec.fuel;
  barGauge(g, x0 + gap * 4, cy, r, 'FUEL L', fuelFrac, fuelFrac < 0.15 ? RED : fuelFrac < 0.3 ? AMBER : GREEN, `${Math.round(plane.fuel)}`);
  // endurance at the present throttle and mixture, under the fuel gauge
  const endur = endurance(plane);
  g.fillStyle = WHITE; g.font = 'bold 10px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(`${Math.floor(endur / 60)}:${String(Math.floor(endur % 60)).padStart(2, '0')} LEFT`, x0 + gap * 4, cy + r + 2);
  const rpm = plane.engineOn && plane.fuel > 0 ? 700 + plane.throttle * 1900 : 0;
  barGauge(g, x0 + gap * 5, cy, r, 'RPM', rpm / 2700, rpm > 2450 ? AMBER : GREEN, `${Math.round(rpm / 10) * 10}`);

  // throttle quadrant, flaps, damage, tank / crates
  const qx = x0 + gap * 5 + r + 34, qy = y + 16, qh = h - 34;
  g.fillStyle = '#0b0e12'; g.beginPath(); g.roundRect(qx, qy, 30, qh, 6); g.fill();
  const ty = qy + qh - 10 - (qh - 20) * plane.throttle;
  g.fillStyle = '#20252c'; g.fillRect(qx + 12, qy + 8, 6, qh - 16);
  g.fillStyle = '#e8e4da'; g.beginPath(); g.roundRect(qx + 2, ty - 8, 26, 16, 4); g.fill();
  g.fillStyle = AMBER; g.font = 'bold 10px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('THR', qx + 15, qy + qh + 13);
  g.fillStyle = '#111'; g.fillText(`${Math.round(plane.throttle * 100)}`, qx + 15, ty + 4);

  const sx = qx + 46;
  g.textAlign = 'left';
  g.fillStyle = AMBER; g.fillText('FLAPS', sx, qy + 10);
  for (let k = 0; k < 3; k++) { g.fillStyle = plane.flaps >= k && (k > 0 || plane.flaps === 0) ? (k ? GREEN : WHITE) : '#2b3038'; g.fillRect(sx + k * 22, qy + 16, 18, 9); }
  g.fillStyle = AMBER; g.fillText('AIRFRAME', sx, qy + 44);
  g.fillStyle = '#2b3038'; g.fillRect(sx, qy + 50, 86, 9);
  g.fillStyle = plane.damage > 0.5 ? RED : plane.damage > 0.2 ? AMBER : GREEN; g.fillRect(sx, qy + 50, 86 * (1 - plane.damage), 9);
  g.fillStyle = AMBER;
  if (plane.spec.tank) {
    g.fillText(`TANK ${Math.round(plane.tankLoad)} L`, sx, qy + 78);
    g.fillStyle = '#2b3038'; g.fillRect(sx, qy + 84, 86, 9);
    g.fillStyle = '#5fc8ff'; g.fillRect(sx, qy + 84, (86 * plane.tankLoad) / plane.spec.tank, 9);
  } else if (plane.spec.cargo) {
    g.fillText('CRATES', sx, qy + 78);
    for (let k = 0; k < plane.spec.cargo; k++) { g.fillStyle = k < plane.cargo ? '#d9a13b' : '#2b3038'; g.fillRect(sx + k * 22, qy + 84, 18, 12); }
  } else {
    g.fillText(`G ${plane.gLoad.toFixed(1)}`, sx, qy + 78);
    g.fillText(`AOA ${Math.round((plane.alpha * 180) / Math.PI)}°`, sx + 44, qy + 78);
  }
  g.fillStyle = WHITE; g.font = 'bold 11px system-ui, sans-serif';
  g.fillText(info.spec.name.toUpperCase(), sx, qy + qh + 13);

  // engine and gear switches: mixture (M) and, on the Swift, the retractable gear (G)
  const cx2 = sx + 100;
  g.font = 'bold 10px system-ui, sans-serif';
  g.fillStyle = AMBER; g.fillText('MIXTURE  M', cx2, qy + 10);
  switchPair(g, cx2, qy + 16, 'RICH', 'LEAN', plane.lean ? 1 : 0, plane.lean ? '#5fc8ff' : GREEN);
  g.fillStyle = AMBER; g.fillText(`BURN ${burnRate(plane).toFixed(1)} L/min`, cx2, qy + 44);
  g.fillStyle = AMBER; g.fillText(plane.spec.retract ? 'GEAR  G' : 'GEAR FIXED', cx2, qy + 70);
  const gearLit = plane.gearDown ? GREEN : plane.agl < 90 && !plane.onGround ? RED : WHITE;
  for (let k = 0; k < 3; k++) { g.fillStyle = plane.gearDown ? gearLit : '#2b3038'; g.beginPath(); g.arc(cx2 + 8 + k * 24, qy + 84, 6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = gearLit; g.fillText(plane.gearDown ? 'DOWN' : 'UP', cx2 + 76, qy + 88);
}

function switchPair(g, x, y, a, b, which, lit) {
  for (let k = 0; k < 2; k++) {
    g.fillStyle = which === k ? lit : '#2b3038';
    g.beginPath(); g.roundRect(x + k * 44, y, 40, 14, 3); g.fill();
    g.fillStyle = which === k ? '#0b0e12' : '#7a828c'; g.textAlign = 'center';
    g.fillText(k ? b : a, x + k * 44 + 20, y + 11);
  }
  g.textAlign = 'left';
}
