// The debrief's flight recorder: the sortie's track drawn over the island chart (rings passed,
// touchdown or crash marked) and its altitude profile against time, coloured by airspeed, with
// stalls shaded red and each event pinned where it happened. It shows what the flight did.
import { mapBase } from '../hud/minimap.js';
import { WORLD_SIZE } from '../world/islands.js';

export function drawRecorder(canvas, sortie) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const track = sortie.track;
  g.fillStyle = '#1d2433'; g.fillRect(0, 0, W, H);
  if (track.length < 2) return;
  // ---- left: plan view, framed on the track
  const mw = Math.round(H);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of track) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
  const span = Math.max(1200, x1 - x0, z1 - z0) * 1.25;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const base = mapBase();
  const px = base.width / WORLD_SIZE;
  g.drawImage(base, (cx - span / 2 + WORLD_SIZE / 2) * px, (cz - span / 2 + WORLD_SIZE / 2) * px, span * px, span * px, 0, 0, mw, mw);
  const toMap = (x, z) => [((x - cx) / span + 0.5) * mw, ((z - cz) / span + 0.5) * mw];
  g.lineWidth = 3; g.strokeStyle = '#ffcf6b'; g.beginPath();
  track.forEach((s, i) => { const [a, b] = toMap(s.x, s.z); i ? g.lineTo(a, b) : g.moveTo(a, b); });
  g.stroke();
  for (const m of sortie.marks) {
    const [a, b] = toMap(m.x, m.z);
    g.fillStyle = m.type === 'crash' ? '#ff3b30' : m.type === 'touchdown' ? '#ffffff' : '#46d36b';
    g.beginPath(); g.arc(a, b, m.type === 'note' ? 3.5 : 6, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#fff'; g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('TRACK', 8, 16);

  // ---- right: altitude profile
  const ox = mw + 14, ow = W - ox - 10, oy = 22, oh = H - 44;
  const tMax = track.at(-1).t;
  const yMax = Math.max(60, ...track.map((s) => s.y)) * 1.1;
  g.strokeStyle = 'rgba(255,255,255,0.15)'; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const yy = oy + (oh * k) / 4; g.beginPath(); g.moveTo(ox, yy); g.lineTo(ox + ow, yy); g.stroke(); }
  const toProf = (t, y) => [ox + (t / tMax) * ow, oy + oh - (y / yMax) * oh];
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1], b = track[i];
    const [ax, ay] = toProf(a.t, a.y), [bx, by] = toProf(b.t, b.y);
    g.strokeStyle = b.stall ? '#ff3b30' : b.kt > 100 ? '#7fd0ff' : b.kt > 60 ? '#46d36b' : '#ffcf6b';
    g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  for (const m of sortie.marks) {
    if (m.type === 'note' && m.kind !== 'ring' && m.kind !== 'good') continue;
    const [a, b] = toProf(m.t, m.y);
    g.fillStyle = m.type === 'crash' ? '#ff3b30' : m.type === 'touchdown' ? '#fff' : '#46d36b';
    g.beginPath(); g.arc(a, b, m.type === 'note' ? 3 : 5, 0, Math.PI * 2); g.fill();
    if (m.type !== 'note') { g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(m.label, Math.min(ox + ow - 30, a), b - 9); }
  }
  g.fillStyle = '#fff'; g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'left';
  g.fillText(`ALTITUDE · ${Math.round(yMax * 3.28084 / 1.1)} ft max`, ox, 15);
  g.textAlign = 'right'; g.fillStyle = '#9fb0c4';
  g.fillText(`${Math.floor(tMax / 60)}:${String(Math.floor(tMax % 60)).padStart(2, '0')}`, ox + ow, H - 8);
  g.textAlign = 'left';
  g.fillText('slow  ·  cruise  ·  fast  ·  stall', ox, H - 8);
}
