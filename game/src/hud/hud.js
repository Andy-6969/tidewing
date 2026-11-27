// The head-up display, drawn on a 2D canvas over the 3D view each frame:
//   heading tape with the target bug · speed tape (knots, stall band) · altitude tape (feet, radar
//   altitude) · pitch ladder and flight-path marker · target box with distance and the leg's
//   "NEXT" cue · mission card (objective, step pips, clock against par, score) · caution lights ·
//   call-outs (RING +100, NEAR MISS, BUTTER 92 fpm) · wind arrow · weather radar · radio box ·
//   pilot logbook (L) · key strip · the lit instrument panel · map.
import { drawInstrumentPanel } from './instruments.js';
import { drawMinimap } from './minimap.js';
import { drawLogbook } from './logbook.js';

const HUD = '#9dffb8', HUD_DIM = 'rgba(157,255,184,0.55)', SHADOW = 'rgba(0,20,10,0.75)', AMBER = '#ffcf6b';

function glow(g) { g.shadowColor = SHADOW; g.shadowBlur = 4; }
function noGlow(g) { g.shadowBlur = 0; }

function fmtTime(s) {
  s = Math.max(0, s);
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

function headingTape(g, cx, y, w, hdgDeg, bugDeg) {
  g.fillStyle = 'rgba(6,18,14,0.45)'; g.beginPath(); g.roundRect(cx - w / 2, y, w, 40, 8); g.fill();
  g.save(); g.beginPath(); g.rect(cx - w / 2, y, w, 40); g.clip();
  glow(g);
  const pxPerDeg = 4.2;
  g.strokeStyle = HUD; g.fillStyle = HUD; g.textAlign = 'center'; g.font = 'bold 13px system-ui, sans-serif';
  for (let d = Math.floor(hdgDeg - 60); d <= hdgDeg + 60; d++) {
    if (d % 5) continue;
    const x = cx + (d - hdgDeg) * pxPerDeg;
    const n = ((d % 360) + 360) % 360;
    g.lineWidth = n % 10 ? 1 : 2;
    g.beginPath(); g.moveTo(x, y + 40); g.lineTo(x, y + (n % 10 ? 33 : 28)); g.stroke();
    if (n % 30 === 0) g.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[n] ?? String(n / 10).padStart(2, '0'), x, y + 22);
  }
  if (bugDeg !== null) {
    let rel = ((bugDeg - hdgDeg + 540) % 360) - 180;
    const x = cx + Math.max(-w / 2 + 8, Math.min(w / 2 - 8, rel * pxPerDeg));
    g.fillStyle = AMBER; g.beginPath(); g.moveTo(x, y + 26); g.lineTo(x - 7, y + 38); g.lineTo(x + 7, y + 38); g.fill();
  }
  noGlow(g);
  g.restore();
  g.fillStyle = '#071510'; g.strokeStyle = HUD; g.lineWidth = 2;
  g.beginPath(); g.roundRect(cx - 30, y + 40, 60, 24, 5); g.fill(); g.stroke();
  g.fillStyle = HUD; g.font = 'bold 16px ui-monospace, monospace';
  g.fillText(String(Math.round(hdgDeg) % 360).padStart(3, '0') + '°', cx, y + 58);
}

function verticalTape(g, x, y, h, value, step, label, right, opts = {}) {
  const w = 72;
  g.fillStyle = 'rgba(6,18,14,0.45)'; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill();
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  glow(g);
  const pxPer = opts.pxPer ?? 3;
  const mid = y + h / 2;
  if (opts.band) {
    const [lo, hi, color] = opts.band;
    g.fillStyle = color;
    const y0 = mid - (hi - value) * pxPer, y1 = mid - (lo - value) * pxPer;
    g.fillRect(right ? x : x + w - 7, y0, 7, y1 - y0);
  }
  g.strokeStyle = HUD; g.fillStyle = HUD; g.font = 'bold 13px system-ui, sans-serif'; g.textAlign = right ? 'left' : 'right';
  const first = Math.floor((value - h / 2 / pxPer) / step) * step;
  for (let v = first; v < value + h / 2 / pxPer; v += step) {
    const yy = mid - (v - value) * pxPer;
    const major = Math.round(v / step) % 2 === 0;
    g.lineWidth = 1.5;
    g.beginPath();
    if (right) { g.moveTo(x, yy); g.lineTo(x + (major ? 14 : 8), yy); } else { g.moveTo(x + w, yy); g.lineTo(x + w - (major ? 14 : 8), yy); }
    g.stroke();
    if (major && v >= 0) g.fillText(String(Math.round(v)), right ? x + 20 : x + w - 20, yy + 5);
  }
  noGlow(g);
  g.restore();
  // read-out box
  g.fillStyle = '#071510'; g.strokeStyle = HUD; g.lineWidth = 2;
  g.beginPath(); g.roundRect(right ? x - 6 : x - 10, mid - 15, w + 16, 30, 5); g.fill(); g.stroke();
  g.fillStyle = HUD; g.font = 'bold 19px ui-monospace, monospace'; g.textAlign = 'center';
  g.fillText(String(Math.round(value)), x + w / 2 + (right ? 2 : -2), mid + 7);
  g.font = 'bold 12px system-ui, sans-serif';
  g.fillText(label, x + w / 2, y - 8);
  if (opts.sub) { g.fillStyle = opts.subColor || HUD; g.fillText(opts.sub, x + w / 2, y + h + 18); }
}

function ladder(g, cx, cy, pitch, bank, fpm) {
  g.save();
  g.translate(cx, cy); g.rotate(-bank);
  glow(g);
  const pxPerDeg = 9;
  const p = (pitch * 180) / Math.PI;
  g.strokeStyle = HUD_DIM; g.fillStyle = HUD_DIM; g.lineWidth = 2; g.font = '11px system-ui, sans-serif';
  for (let d = -30; d <= 30; d += 10) {
    const y = (p - d) * pxPerDeg;
    if (Math.abs(y) > 170) continue;
    if (d === 0) { g.strokeStyle = HUD; g.beginPath(); g.moveTo(-260, y); g.lineTo(-60, y); g.moveTo(60, y); g.lineTo(260, y); g.stroke(); g.strokeStyle = HUD_DIM; continue; }
    g.setLineDash(d < 0 ? [8, 6] : []);
    g.beginPath(); g.moveTo(-110, y); g.lineTo(-50, y); g.lineTo(-50, y + (d > 0 ? 8 : -8)); g.moveTo(110, y); g.lineTo(50, y); g.lineTo(50, y + (d > 0 ? 8 : -8)); g.stroke();
    g.setLineDash([]);
    g.textAlign = 'right'; g.fillText(String(Math.abs(d)), -116, y + 4);
    g.textAlign = 'left'; g.fillText(String(Math.abs(d)), 116, y + 4);
  }
  noGlow(g);
  g.restore();
  // fixed aircraft reference (waterline)
  g.strokeStyle = HUD; g.lineWidth = 2.5; glow(g);
  g.beginPath(); g.moveTo(cx - 34, cy); g.lineTo(cx - 14, cy); g.lineTo(cx - 7, cy + 8); g.lineTo(cx, cy); g.lineTo(cx + 7, cy + 8); g.lineTo(cx + 14, cy); g.lineTo(cx + 34, cy); g.stroke();
  // flight path marker: where the aircraft is actually going
  if (fpm) {
    g.beginPath(); g.arc(fpm.x, fpm.y, 8, 0, Math.PI * 2);
    g.moveTo(fpm.x - 8, fpm.y); g.lineTo(fpm.x - 20, fpm.y); g.moveTo(fpm.x + 8, fpm.y); g.lineTo(fpm.x + 20, fpm.y); g.moveTo(fpm.x, fpm.y - 8); g.lineTo(fpm.x, fpm.y - 16);
    g.stroke();
  }
  noGlow(g);
}

function targetBox(g, t, W, H) {
  if (!t) return;
  const { x, y, onScreen, dist, label, next } = t;
  g.strokeStyle = AMBER; g.fillStyle = AMBER; g.lineWidth = 2.5; glow(g);
  g.font = 'bold 13px system-ui, sans-serif'; g.textAlign = 'center';
  const d = dist > 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
  if (onScreen) {
    g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x + 16, y); g.lineTo(x, y + 16); g.lineTo(x - 16, y); g.closePath(); g.stroke();
    g.fillText(`${label} · ${d}`, x, y - 24);
    if (next) { g.fillStyle = t.fuelShort ? '#ff8a6a' : 'rgba(255,207,107,0.9)'; g.font = 'bold 12px system-ui, sans-serif'; g.fillText(next, x, y + 34); }
  } else {
    // edge arrow pointing round to the target
    const ang = Math.atan2(y - H / 2, x - W / 2);
    const ex = W / 2 + Math.cos(ang) * Math.min(W * 0.36, 300), ey = H / 2 + Math.sin(ang) * Math.min(H * 0.3, 190);
    g.save(); g.translate(ex, ey); g.rotate(ang);
    g.beginPath(); g.moveTo(18, 0); g.lineTo(-6, -12); g.lineTo(-6, 12); g.closePath(); g.fill();
    g.restore();
    g.fillText(`${label} · ${d}`, ex, ey + 30);
  }
  noGlow(g);
}

// Shortens text with an ellipsis until it fits maxW at the current font.
function fit(g, text, maxW) {
  if (g.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 4 && g.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

// Mission card: the whole objective checklist, ticked as each step is done, the live step in amber.
function missionCard(g, x, y, info) {
  const n = info.checklist.length;
  const w = cardW(info.W), h = 84 + n * 21;
  g.fillStyle = 'rgba(8,16,24,0.72)'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
  g.strokeStyle = 'rgba(255,207,107,0.6)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = AMBER; g.font = 'bold 12px system-ui, sans-serif'; g.textAlign = 'left';
  g.fillText(fit(g, `MISSION ${info.mission.id}/12 · ${info.mission.region.toUpperCase()} · ${info.spec.name.toUpperCase()}`, w - 28), x + 14, y + 22);
  g.fillStyle = '#fff'; g.font = 'bold 21px system-ui, sans-serif';
  g.fillText(info.mission.name, x + 14, y + 47);
  for (let i = 0; i < n; i++) {
    const yy = y + 70 + i * 21;
    const done = i < info.index, live = i === info.index;
    g.strokeStyle = done ? '#46d36b' : live ? AMBER : 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5;
    g.strokeRect(x + 15, yy - 10, 11, 11);
    if (done) { g.fillStyle = '#46d36b'; g.fillRect(x + 17, yy - 8, 7, 7); }
    if (live) { g.fillStyle = AMBER; g.fillRect(x + 18, yy - 7, 5, 5); }
    g.font = live ? 'bold 14px system-ui, sans-serif' : '13px system-ui, sans-serif';
    g.fillStyle = done ? '#8fdc9f' : live ? '#fff' : 'rgba(223,233,240,0.55)';
    g.fillText(fit(g, info.checklist[i], w - 46), x + 34, yy);
  }
  g.font = 'bold 14px ui-monospace, monospace'; g.fillStyle = info.time > info.mission.par ? '#ff8a6a' : '#fff';
  g.fillText(`${fmtTime(info.time)} / PAR ${fmtTime(info.mission.par)}`, x + 14, y + h - 12);
  g.fillStyle = AMBER; g.textAlign = 'right';
  g.fillText(`${info.score} PTS`, x + w - 14, y + h - 12);
  return h;
}

// Left-column width: stays left of the speed tape however wide the screen is.
function cardW(W) { return Math.max(220, Math.min(360, W / 2 - 380 - 30)); }

// Radio box above the panel: who is calling, on what frequency, and the call itself (wrapped).
function radioBox(g, x, y, radio, now) {
  if (!radio) return;
  const w = 380;
  g.font = '13px system-ui, sans-serif';
  const words = radio.text.split(' '), lines = [];
  let line = '';
  for (const wd of words) { const t = line ? `${line} ${wd}` : wd; if (g.measureText(t).width > w - 28) { lines.push(line); line = wd; } else line = t; }
  lines.push(line);
  const h = 30 + lines.slice(0, 3).length * 17;
  const fresh = Math.max(0, 1 - (radio.age ?? 99) / 1.2);
  g.fillStyle = 'rgba(8,16,24,0.74)'; g.beginPath(); g.roundRect(x, y - h, w, h, 10); g.fill();
  g.strokeStyle = fresh > 0 ? `rgba(95,200,255,${0.5 + fresh * 0.5})` : 'rgba(95,200,255,0.45)'; g.lineWidth = 1.5; g.stroke();
  g.textAlign = 'left'; g.fillStyle = '#5fc8ff'; g.font = 'bold 11px system-ui, sans-serif';
  g.fillText(`RADIO · ${radio.freq} · ${radio.who.toUpperCase()}`, x + 14, y - h + 18);
  g.fillStyle = '#eef4f8'; g.font = '13px system-ui, sans-serif';
  lines.slice(0, 3).forEach((l, i) => g.fillText(l, x + 14, y - h + 36 + i * 17));
}

// One line of every key along the top of the instrument panel.
function keyStrip(g, cx, y, text) {
  g.font = '11px system-ui, sans-serif'; g.textAlign = 'center';
  const tw = g.measureText(text).width + 24;
  g.fillStyle = 'rgba(8,16,24,0.6)'; g.beginPath(); g.roundRect(cx - tw / 2, y - 14, tw, 19, 9); g.fill();
  g.fillStyle = '#cfe3ee'; g.fillText(text, cx, y);
}

function cautions(g, cx, y, warnings) {
  let x = cx - (warnings.length * 128) / 2;
  const flash = Math.floor(performance.now() / 260) % 2 === 0;
  for (const w of warnings.slice(0, 4)) {
    const color = w.level >= 3 ? '#ff3b30' : w.level === 2 ? '#ffb020' : '#7fd0ff';
    g.fillStyle = w.level >= 3 && flash ? color : 'rgba(10,10,10,0.78)';
    g.strokeStyle = color; g.lineWidth = 2.5;
    g.beginPath(); g.roundRect(x, y, 120, 32, 6); g.fill(); g.stroke();
    g.fillStyle = w.level >= 3 && flash ? '#fff' : color; g.font = 'bold 15px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(w.id, x + 60, y + 22);
    x += 128;
  }
}

function callouts(g, cx, y, feed, now) {
  let yy = y;
  for (const c of feed) {
    const age = (now - c.t) / 1000;
    if (age > 2.6) continue;
    const a = Math.min(1, 2.6 - age);
    const color = c.kind === 'miss' ? '#ff8a6a' : c.kind === 'near' ? '#7fe0ff' : c.kind === 'land' ? '#ffffff' : AMBER;
    g.globalAlpha = a; glow(g);
    g.fillStyle = color; g.font = `900 ${c.big ? 34 : 24}px system-ui, sans-serif`; g.textAlign = 'center';
    g.fillText(c.text, cx, yy - age * 14);
    noGlow(g); g.globalAlpha = 1;
    yy += c.big ? 42 : 32;
  }
}

// Wind box: direction and strength, plus the headwind and crosswind it makes on the present heading.
function windArrow(g, x, y, wind, headingRad) {
  const rel = ((wind.fromDeg * Math.PI) / 180) - headingRad;
  const hw = Math.round(wind.kt * Math.cos(rel)), xw = Math.round(wind.kt * Math.sin(rel));
  g.fillStyle = 'rgba(8,16,24,0.6)'; g.beginPath(); g.roundRect(x, y, 150, 60, 8); g.fill();
  g.font = 'bold 11px ui-monospace, monospace'; g.textAlign = 'left';
  g.fillStyle = hw >= 0 ? '#9fe0a8' : '#ffb27a';
  g.fillText(hw >= 0 ? `HW ${hw}` : `TW ${-hw}`, x + 10, y + 52);
  g.fillStyle = Math.abs(xw) > 12 ? '#ff8a6a' : Math.abs(xw) > 7 ? AMBER : '#cfe3ee';
  g.fillText(`XW ${Math.abs(xw)}${xw > 0 ? 'R' : xw < 0 ? 'L' : ''}`, x + 64, y + 52);
  g.save(); g.translate(x + 22, y + 21); g.rotate((wind.fromDeg * Math.PI) / 180 + Math.PI);
  g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 12); g.lineTo(0, -12); g.lineTo(-6, -5); g.moveTo(0, -12); g.lineTo(6, -5); g.stroke();
  g.restore();
  g.fillStyle = '#fff'; g.font = 'bold 13px system-ui, sans-serif'; g.textAlign = 'left';
  g.fillText(`WIND ${String(wind.fromDeg).padStart(3, '0')}°/${wind.kt} kt`, x + 40, y + 18);
  g.fillStyle = wind.storm ? '#ff8a6a' : wind.gusting ? AMBER : '#9fb8c8'; g.font = '11px system-ui, sans-serif';
  g.fillText(wind.storm ? 'STORM CELL' : wind.gusting ? 'GUSTING' : 'STEADY', x + 40, y + 34);
}

// Weather radar card under the wind box: turbulence, gust spread, and the storm cell's range and
// bearing (or that you are inside it).
function weatherCard(g, x, y, w, wx) {
  const h = 76;
  g.fillStyle = 'rgba(8,16,24,0.6)'; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill();
  g.textAlign = 'left'; g.fillStyle = AMBER; g.font = 'bold 11px system-ui, sans-serif';
  g.fillText('WEATHER RADAR', x + 10, y + 16);
  const rows = [
    ['TURBULENCE', wx.turb, wx.turb === 'SEVERE' ? '#ff6a4a' : wx.turb === 'MODERATE' ? AMBER : wx.turb === 'LIGHT' ? '#cfe3ee' : '#7fe39a'],
    ['STORM CELL', wx.cell ? (wx.cell.inside ? 'INSIDE' : `${wx.cell.km.toFixed(1)} km ${String(wx.cell.brg).padStart(3, '0')}°`) : 'NONE', wx.cell ? (wx.cell.inside || wx.cell.km < 1 ? '#ff6a4a' : AMBER) : '#7fe39a'],
    ['GUSTS', wx.gustKt ? `±${wx.gustKt} kt` : 'NIL', wx.gustKt > 8 ? AMBER : '#cfe3ee'],
  ];
  g.font = '11px system-ui, sans-serif';
  rows.forEach(([k, v, c], i) => {
    g.fillStyle = '#9fb8c8'; g.textAlign = 'left'; g.fillText(k, x + 10, y + 34 + i * 15);
    g.fillStyle = c; g.textAlign = 'right'; g.font = 'bold 11px system-ui, sans-serif'; g.fillText(v, x + w - 10, y + 34 + i * 15);
    g.font = '11px system-ui, sans-serif';
  });
  g.textAlign = 'left';
}

// info: everything the frame needs (see main.js drawFrame)
export function drawHud(g, W, H, info) {
  g.clearRect(0, 0, W, H);
  const p = info.plane;
  const panelH = Math.round(Math.min(170, H * 0.22));
  const cy = (H - panelH) * 0.5 + 10;
  ladder(g, W / 2, cy, p.pitch, p.bank, info.fpm);
  targetBox(g, info.target, W, H - panelH);
  headingTape(g, W / 2, 12, Math.min(520, W * 0.4), (p.heading * 180) / Math.PI, info.bugDeg);
  const kt = p.airspeed * 1.94384, ft = p.pos.y * 3.28084;
  const tapeH = Math.min(300, H - panelH - 190);
  verticalTape(g, W / 2 - 380, cy - tapeH / 2, tapeH, kt, 10, 'KT', false, { pxPer: 3, band: [0, info.spec.stallKt, 'rgba(255,59,48,0.85)'], sub: `GS ${Math.round(Math.hypot(p.vel.x, p.vel.z) * 1.94384)}` });
  const radar = Math.max(0, p.agl * 3.28084);
  verticalTape(g, W / 2 + 308, cy - tapeH / 2, tapeH, ft, 50, 'FT', true, { pxPer: 0.6, sub: radar < 1500 ? `R ${Math.round(radar)}` : '', subColor: radar < 100 ? AMBER : HUD });
  // vertical speed beside the altitude tape
  g.fillStyle = HUD; g.font = 'bold 13px ui-monospace, monospace'; g.textAlign = 'left';
  g.fillText(`${p.vel.y >= 0 ? '▲' : '▼'}${Math.abs(Math.round(p.vel.y * 196.85 / 10) * 10)}`, W / 2 + 392, cy + 5);
  const cardH = missionCard(g, 16, 14, { ...info, W });
  if (info.logbook) drawLogbook(g, 16, 14 + cardH + 8, cardW(W), info.logbook);
  const mapS = Math.min(210, W * 0.17);
  drawMinimap(g, { x: W - mapS - 16, y: 14, w: mapS, h: mapS }, p, info.marks, { storm: info.storm });
  windArrow(g, W - mapS - 16, mapS + 24, info.wind, p.heading);
  if (info.weather) weatherCard(g, W - mapS - 16, mapS + 92, mapS, info.weather);
  cautions(g, W / 2, 82, info.warnings);
  callouts(g, W / 2, cy - 110, info.feed, info.now);
  const pw = Math.min(W - 24, 1060);
  drawInstrumentPanel(g, { x: (W - pw) / 2, y: H - panelH, w: pw, h: panelH }, p, info);
  radioBox(g, 16, H - panelH - 30, info.radio);
  if (info.keys) keyStrip(g, W / 2, H - panelH - 8, info.keys);
}
