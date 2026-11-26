// The moving map, top right: the islands painted once from the heightfield into an offscreen
// canvas, then each frame the route (rings in order, drop circles, fires, survey marks), the five
// airfields with their runway lines, a storm cell if there is one, and the aircraft arrow.
import { heightAt, AIRFIELDS, WORLD_SIZE } from '../world/islands.js';

let base = null;
const RES = 220;

function paintBase() {
  base = document.createElement('canvas');
  base.width = base.height = RES;
  const g = base.getContext('2d');
  const img = g.createImageData(RES, RES);
  for (let j = 0; j < RES; j++) {
    for (let i = 0; i < RES; i++) {
      const x = (i / RES - 0.5) * WORLD_SIZE, z = (j / RES - 0.5) * WORLD_SIZE;
      const h = heightAt(x, z);
      let c;
      if (h < -12) c = [24, 78, 120];
      else if (h < 1) c = [52, 150, 160];
      else if (h < 8) c = [222, 205, 150];
      else if (h < 140) c = [104, 160, 82];
      else if (h < 420) c = [130, 128, 102];
      else c = [226, 228, 230];
      const k = (j * RES + i) * 4;
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
}

export function mapBase() {
  if (!base) paintBase();
  return base;
}

// Draws the map into box; marks = [{ x, z, kind, label, active, done }]; view = metres shown across.
export function drawMinimap(g, box, plane, marks, opts = {}) {
  if (!base) paintBase();
  const { x, y, w, h } = box;
  const view = opts.view ?? 6400;
  const scale = w / view;
  const cx = x + w / 2, cy = y + h / 2;
  const toScreen = (wx, wz) => [cx + (wx - plane.pos.x) * scale, cy + (wz - plane.pos.z) * scale];
  g.save();
  g.beginPath(); g.roundRect(x, y, w, h, 12); g.clip();
  const px = RES / WORLD_SIZE;
  const srcW = view * px;
  g.fillStyle = '#184e78'; g.fillRect(x, y, w, h);
  g.drawImage(base, (plane.pos.x + WORLD_SIZE / 2) * px - srcW / 2, (plane.pos.z + WORLD_SIZE / 2) * px - srcW / 2, srcW, srcW, x, y, w, h);
  if (opts.storm) {
    const [sx, sy] = toScreen(opts.storm.x, opts.storm.z);
    g.fillStyle = 'rgba(70,80,100,0.45)'; g.beginPath(); g.arc(sx, sy, opts.storm.r * scale, 0, Math.PI * 2); g.fill();
  }
  for (const f of AIRFIELDS) {
    const a = (f.heading * Math.PI) / 180, hl = f.length / 2;
    const [ax, ay] = toScreen(f.x - Math.sin(a) * hl, f.z + Math.cos(a) * hl);
    const [bx, by] = toScreen(f.x + Math.sin(a) * hl, f.z - Math.cos(a) * hl);
    g.strokeStyle = '#1c1f24'; g.lineWidth = 5; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    g.strokeStyle = '#f4f1e8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    g.fillStyle = '#f4f1e8'; g.font = 'bold 10px system-ui, sans-serif'; g.textAlign = 'left';
    g.fillText(f.id, bx + 4, by - 3);
  }
  // route line through what is left to do
  const todo = marks.filter((m) => !m.done);
  if (todo.length) {
    g.strokeStyle = 'rgba(255,207,107,0.9)'; g.lineWidth = 2; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(cx, cy);
    for (const m of todo) { const [mx, my] = toScreen(m.x, m.z); g.lineTo(mx, my); }
    g.stroke(); g.setLineDash([]);
  }
  for (const m of marks) {
    const [mx, my] = toScreen(m.x, m.z);
    g.globalAlpha = m.done ? 0.35 : 1;
    if (m.kind === 'ring') { g.strokeStyle = m.active ? '#ffcf6b' : '#ff8a3d'; g.lineWidth = m.active ? 3 : 2; g.beginPath(); g.arc(mx, my, m.active ? 6 : 4, 0, Math.PI * 2); g.stroke(); }
    else if (m.kind === 'fire') { g.fillStyle = '#ff5a2a'; g.beginPath(); g.arc(mx, my, 5, 0, Math.PI * 2); g.fill(); }
    else if (m.kind === 'drop' || m.kind === 'rescue') { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(mx, my, 6, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(mx, my, 2, 0, Math.PI * 2); g.stroke(); }
    else if (m.kind === 'photo') { g.fillStyle = '#7fe0ff'; g.fillRect(mx - 4, my - 4, 8, 8); }
    else if (m.kind === 'field') { g.strokeStyle = '#46d36b'; g.lineWidth = 2.5; g.strokeRect(mx - 7, my - 7, 14, 14); }
    if (m.active && m.label) { g.fillStyle = '#ffcf6b'; g.font = 'bold 10px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(m.label, mx, my - 9); }
    g.globalAlpha = 1;
  }
  // aircraft arrow, map is north-up
  g.translate(cx, cy); g.rotate(plane.heading);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(x, y, w, h, 12); g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('N', x + w / 2, y + 13);
}
