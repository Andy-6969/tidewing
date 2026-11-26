// The debrief card over the frozen world: MISSION COMPLETE with rating letter, stars and the score
// line by line, the touchdown read-out (sink rate, centreline, grade) and time against par; or
// MISSION FAILED with what happened, where, and how far you got. Beside it, the flight recorder.
import { drawRecorder } from './flight-recorder.js';

export function renderDebrief(root, mission, result, run, sortie, actions) {
  const ok = sortie.outcome === 'complete';
  const td = run.touchdowns.at(-1);
  const t = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  root.innerHTML = `
  <div class="debrief ${ok ? 'win' : 'lose'}">
    <div class="eyebrow">MISSION ${mission.id}/12 · ${mission.name.toUpperCase()}</div>
    <h2>${ok ? 'MISSION COMPLETE' : 'MISSION FAILED'}</h2>
    <div class="split">
      <div>
        ${ok ? `<div class="grade"><b>${result.rating}</b><span>${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}</span></div>` : `<p class="cause">${sortie.cause}</p><p class="progress">Reached step ${sortie.index + 1} of ${sortie.steps.length} · ${t(run.time)} flown</p>`}
        ${ok ? `<table>${result.lines.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}<tr class="sum"><td>TOTAL</td><td>${result.score}</td></tr></table>` : ''}
      </div>
      <canvas id="recorder" width="440" height="200"></canvas>
    </div>
    <div class="cards">
      <div><small>TIME</small><b>${t(run.time)}</b><span>par ${t(mission.par)}</span></div>
      <div><small>TOUCHDOWN</small><b>${td ? `${td.fpm} fpm` : '—'}</b><span>${td ? `${td.grade.label} · ${td.grade.score}/100` : 'no landing'}</span></div>
      <div><small>CENTRELINE</small><b>${td?.field ? `${Math.abs(td.offset)} m` : '—'}</b><span>${td?.field || ''}</span></div>
      <div><small>FUEL · AIRFRAME</small><b>${Math.round(run.fuelLeft * 100)}% · ${Math.round((1 - run.damage) * 100)}%</b><span>${run.bullseyes} bullseyes</span></div>
    </div>
    <div class="row">
      <button id="retry">↻ RETRY [R]</button>
      ${ok && mission.id < 12 ? '<button id="next" class="primary">NEXT MISSION ▸ [Enter]</button>' : ''}
      <button id="map">CAMPAIGN MAP [Esc]</button>
    </div>
  </div>`;
  drawRecorder(root.querySelector('#recorder'), sortie);
  root.querySelector('#retry').onclick = actions.retry;
  root.querySelector('#map').onclick = actions.map;
  root.querySelector('#next')?.addEventListener('click', actions.next);
}
