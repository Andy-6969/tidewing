// The campaign screen: a painted chart of the Saltmere Archipelago with the twelve mission pins on
// their islands and the route between them, the selected mission's briefing (goals step by step,
// aircraft with its handling bars, weather, wind, par, fuel, stars) and the hangar of four aircraft.
import { MISSIONS, unlocked, totalStars } from '../missions/campaign.js';
import { FLEET, FLEET_ORDER, stallSpeed } from '../aircraft/fleet.js';
import { heightAt, AIRFIELDS, WORLD_SIZE } from '../world/islands.js';
import { WEATHER } from '../world/sky.js';

const STEP_NAMES = { takeoff: 'Take off', rings: 'Ring course', land: 'Land & stop', drop: 'Cargo drop', scoop: 'Scoop water', douse: 'Douse fire', photo: 'Photo survey', refuel: 'Refuel stop', pickup: 'Water rescue' };
const STEP_ICONS = { takeoff: '↗', rings: '◎', land: '⊥', drop: '▣', scoop: '≈', douse: '✸', photo: '◉', refuel: '⛽', pickup: '✚' };

let chart = null;
function paintChart(size) {
  chart = document.createElement('canvas');
  chart.width = chart.height = size;
  const g = chart.getContext('2d');
  const img = g.createImageData(size, size);
  const view = WORLD_SIZE * 0.86;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i / size - 0.5) * view, z = (j / size - 0.5) * view;
    const h = heightAt(x, z);
    let c;
    if (h < -20) c = [38, 110, 160]; else if (h < -4) c = [60, 160, 175]; else if (h < 1) c = [120, 205, 195];
    else if (h < 8) c = [238, 220, 165]; else if (h < 90) c = [140, 190, 100]; else if (h < 230) c = [112, 160, 86];
    else if (h < 450) c = [160, 148, 120]; else c = [240, 240, 236];
    // contour lines every 100 m
    if (h > 8 && Math.floor(h / 100) !== Math.floor(heightAt(x + view / size, z) / 100)) c = c.map((v) => v * 0.72);
    const k = (j * size + i) * 4;
    img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return view;
}

function missionAnchor(m) {
  const s = m.steps.find((st) => st.type === 'rings') || m.steps.find((st) => st.type === 'land' || st.type === 'refuel');
  if (m.start.air && !(s && s.type === 'rings')) {
    const t = m.steps[0];
    const p = t.targets?.[0] || t.fires?.[0] || t.marks?.[0] || t.spot || t.area || m.start.air;
    return { x: p.x, z: p.z };
  }
  if (s?.type === 'rings') return { x: s.rings[Math.floor(s.rings.length / 2)].x, z: s.rings[Math.floor(s.rings.length / 2)].z };
  const f = AIRFIELDS.find((a) => a.id === (s?.field || m.start.field));
  return { x: f.x, z: f.z };
}

function bar(label, v) {
  return `<div class="stat"><span>${label}</span><i><b style="width:${Math.round(Math.max(0.08, Math.min(1, v)) * 100)}%"></b></i></div>`;
}

export function renderCampaign(root, progress, selectedId, actions) {
  const sel = MISSIONS.find((m) => m.id === selectedId) || MISSIONS[0];
  const spec = FLEET[sel.aircraft];
  const stars = (id) => '★'.repeat(progress.stars[id] || 0) + '☆'.repeat(3 - (progress.stars[id] || 0));
  root.innerHTML = `
  <div class="campaign">
    <header>
      <div class="brand"><h1>TIDEWING</h1><p>Archipelago Air Post</p></div>
      <div class="counts"><b>12</b> missions <b>4</b> aircraft <b>5</b> airfields <b>9</b> objective types</div>
      <div class="total">★ ${totalStars(progress)} / 36</div>
    </header>
    <div class="chartwrap"><canvas id="chart" width="560" height="560"></canvas></div>
    <aside class="brief">
      <div class="eyebrow">MISSION ${sel.id} · ${sel.region.toUpperCase()}</div>
      <h2>${sel.name}</h2>
      <p class="blurb">${sel.brief}</p>
      <ol class="steps">${sel.steps.map((s, i) => `<li><em>${STEP_ICONS[s.type]}</em>${i + 1}. ${STEP_NAMES[s.type]}${s.rings ? ` · ${s.rings.length} rings` : s.targets ? ` · ${s.targets.length} targets` : s.fires ? ' · 1 fire' : s.marks ? ` · ${s.marks.length} marks` : s.field ? ` · ${AIRFIELDS.find((a) => a.id === s.field).name}` : ''}</li>`).join('')}</ol>
      <div class="facts">
        <div><small>WEATHER</small>${sel.weather.toUpperCase()}</div>
        <div><small>WIND</small>${String(sel.wind.from).padStart(3, '0')}° / ${Math.round(sel.wind.speed * 1.94)} kt${sel.wind.gust ? ' G' : ''}</div>
        <div><small>PAR</small>${Math.floor(sel.par / 60)}:${String(sel.par % 60).padStart(2, '0')}</div>
        <div><small>FUEL</small>${Math.round((sel.fuel ?? 1) * 100)}%</div>
      </div>
      <div class="plane">
        <div class="pname"><b>${spec.name}</b> <span>${spec.role}</span></div>
        ${bar('SPEED', spec.vne / 120)}${bar('ROLL', spec.rollRate / 3.4)}${bar('SHORT FIELD', 1.4 - stallSpeed(spec) / 40)}${bar('RANGE', (spec.fuel / spec.burn) / 7.5)}
        <p>${spec.blurb} Stalls at ${Math.round(stallSpeed(spec) * 1.94384)} kt.</p>
      </div>
      <p class="tip">TIP · ${sel.tip}</p>
      <div class="row"><span class="stars">${stars(sel.id)}</span><button id="fly" ${unlocked(progress, sel) ? '' : 'disabled'}>FLY MISSION ${sel.id} ▸</button></div>
    </aside>
    <footer class="hangar">${FLEET_ORDER.map((id) => `<div class="hcard ${id === sel.aircraft ? 'on' : ''}"><i style="background:#${FLEET[id].colors.body.toString(16).padStart(6, '0')};border-color:#${FLEET[id].colors.trim.toString(16).padStart(6, '0')}"></i><b>${FLEET[id].name}</b><span>${FLEET[id].role}</span></div>`).join('')}
      <div class="keys">W/S pitch · A/D roll · Q/E rudder · Shift/Ctrl or wheel throttle · F flaps · Space brakes · B drop · C camera · mouse = stick</div></footer>
  </div>`;
  const cv = root.querySelector('#chart');
  const g = cv.getContext('2d');
  const view = chart ? WORLD_SIZE * 0.86 : paintChart(560);
  g.drawImage(chart, 0, 0);
  const toPx = (x, z) => [(x / view + 0.5) * 560, (z / view + 0.5) * 560];
  for (const f of AIRFIELDS) {
    const [px, py] = toPx(f.x, f.z);
    g.fillStyle = '#1d2433'; g.font = 'bold 11px system-ui'; g.textAlign = 'left';
    g.fillText(`✈ ${f.name}`, px + 8, py + 18);
  }
  const anchors = MISSIONS.map(missionAnchor);
  g.strokeStyle = 'rgba(29,36,51,0.55)'; g.setLineDash([6, 5]); g.lineWidth = 2;
  g.beginPath();
  anchors.forEach((a, i) => { const [px, py] = toPx(a.x, a.z); i ? g.lineTo(px, py) : g.moveTo(px, py); });
  g.stroke(); g.setLineDash([]);
  MISSIONS.forEach((m, i) => {
    const [px, py] = toPx(anchors[i].x + (i % 3 - 1) * 90, anchors[i].z + ((i * 7) % 3 - 1) * 90);
    const open = unlocked(progress, m), on = m.id === sel.id;
    g.fillStyle = on ? '#e2711d' : open ? '#f4f1e8' : 'rgba(40,50,60,0.65)';
    g.strokeStyle = '#1d2433'; g.lineWidth = on ? 4 : 2.5;
    g.beginPath(); g.arc(px, py, on ? 17 : 14, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = on ? '#fff' : open ? '#1d2433' : '#aab'; g.font = 'bold 13px system-ui'; g.textAlign = 'center';
    g.fillText(String(m.id), px, py + 5);
    const st = progress.stars[m.id] || 0;
    if (st) { g.fillStyle = '#f2c230'; g.font = '11px system-ui'; g.fillText('★'.repeat(st), px, py - 20); }
    m._pin = [px, py];
  });
  cv.onclick = (e) => {
    const r = cv.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 560, y = ((e.clientY - r.top) / r.height) * 560;
    const hit = MISSIONS.find((m) => Math.hypot(m._pin[0] - x, m._pin[1] - y) < 20);
    if (hit) actions.select(hit.id);
  };
  root.querySelector('#fly').onclick = () => actions.fly(sel.id);
  void WEATHER;
}
