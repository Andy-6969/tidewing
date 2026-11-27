// TIDEWING: Archipelago Air Post. Boots the world, then runs the screens:
//   campaign map → fly (fixed-step sim, chase camera, HUD) → debrief → retry / next / map.
// The sim (src/sim, src/missions) is plain numbers stepped at 120 Hz by sim/step.js; this file only
// wires it to three.js, the HUD canvas, the DOM screens, sound and input.
import * as THREE from 'three';
import { createSortie, tickSortie, objectiveLine, currentTarget, runSummary } from './sim/sortie.js';
import { createClock, advance } from './sim/step.js';
import { MISSIONS, loadProgress, saveResult, scoreSortie } from './missions/campaign.js';
import { FLEET, FLEET_ORDER, stallSpeed } from './aircraft/fleet.js';
import { buildAircraft, animateAircraft } from './aircraft/model.js';
import { endurance } from './sim/flight-model.js';
import { stepLabel } from './missions/objectives.js';
import { buildTerrain } from './world/terrain.js';
import { buildAirfields, updatePapi, windsockToward } from './world/airfields.js';
import { buildSky, driftClouds, followCamera, aimSun } from './world/sky.js';
import { buildSea, animateSea } from './world/water.js';
import { WORLD_SIZE } from './world/islands.js';
import { buildMarkers, updateMarkers, mapMarks } from './world/markers.js';
import { createChaseCam, updateCam, snapCam, CAMERA_MODES } from './camera/chase-cam.js';
import { drawHud } from './hud/hud.js';
import { createParticles, stepParticles, emitWorld, emit } from './fx/particles.js';
import { createFeel, feelEvents } from './fx/feel.js';
import { bindInput, readControls, pressed, clearEdges } from './input.js';
import { startAudio, updateAudio, playEvent } from './audio.js';
import { windReadout, weatherReadout } from './sim/wind.js';
import { renderCampaign } from './ui/campaign-screen.js';
import { renderDebrief } from './ui/debrief-screen.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('view');
const hudCanvas = document.getElementById('hud');
const screen = document.getElementById('screen');
const hg = hudCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.5, 40000);
buildTerrain(scene);
const sea = buildSea(scene, WORLD_SIZE * 4);
const fields = buildAirfields(scene);
let sky = buildSky(scene, 'clear');
sky.weatherKey = 'clear';
const particles = createParticles(scene);
const cam = createChaseCam(camera);
const meshes = Object.fromEntries(FLEET_ORDER.map((id) => { const m = buildAircraft(FLEET[id]); m.visible = false; scene.add(m); return [id, m]; }));
bindInput(canvas);

const app = {
  mode: 'campaign', progress: loadProgress(), selected: 1, sortie: null, markers: null,
  clock: createClock(), feel: createFeel(), ctl: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: false, release: false },
  camMode: 0, result: null, idle: 0,
};
const params = new URLSearchParams(location.search);
window.tidewing = app; // read-only handle for tools/playtest.mjs

function setWeather(key) {
  if (sky.weatherKey === key) return;
  for (const o of [sky.dome, sky.sun, sky.hemi, sky.clouds, sky.disc]) scene.remove(o);
  sky = buildSky(scene, key);
  sky.weatherKey = key;
}

function startMission(id) {
  const mission = MISSIONS.find((m) => m.id === id);
  app.selected = id;
  if (app.markers) scene.remove(app.markers.group);
  app.sortie = createSortie(mission);
  app.markers = buildMarkers(scene, app.sortie);
  setWeather(mission.weather);
  for (const [k, m] of Object.entries(meshes)) m.visible = k === mission.aircraft;
  app.ctl.throttle = app.sortie.plane.throttle;
  app.clock = createClock();
  app.feel = createFeel();
  app.result = null;
  app.mode = 'flying';
  screen.innerHTML = '';
  screen.className = '';
  cam.mode = CAMERA_MODES[app.camMode];
  snapCam(cam, app.sortie.plane);
  clearEdges();
}

function showCampaign() {
  app.mode = 'campaign';
  screen.className = 'full';
  renderCampaign(screen, app.progress, app.selected, {
    select: (id) => { app.selected = id; showCampaign(); },
    fly: (id) => { startAudio(); startMission(id); },
  });
}

function showDebrief() {
  const s = app.sortie;
  const run = runSummary(s);
  app.result = s.outcome === 'complete' ? scoreSortie(s.mission, run) : null;
  if (app.result) saveResult(app.progress, { mission: s.mission, ...app.result });
  app.mode = 'debrief';
  screen.className = 'over';
  renderDebrief(screen, s.mission, app.result, run, s, {
    retry: () => startMission(s.mission.id),
    next: () => startMission(Math.min(12, s.mission.id + 1)),
    map: () => { app.selected = Math.min(12, s.mission.id + (s.outcome === 'complete' ? 1 : 0)); showCampaign(); },
  });
}

function project(v, W, H) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, onScreen: p.z < 1 && Math.abs(p.x) < 0.92 && Math.abs(p.y) < 0.85 };
}

function tick(dt) {
  const s = app.sortie;
  const events = tickSortie(s, app.ctl, dt);
  app.ctl.release = false;
  for (const e of events) playEvent(e);
  feelEvents(app.feel, events, { cam, particles, plane: s.plane, clock: app.clock, storm: s.wind.inStorm });
  if (events.some((e) => e.type === 'note' && e.kind === 'water')) emit(particles, 'water', s.plane.pos, s.plane.vel.clone().multiplyScalar(0.5), 60, 6);
  if (s.outcome && !app.endAt) app.endAt = performance.now() + (s.outcome === 'failed' ? 2600 : 1600);
}

export function drawFrame(W, H, now) {
  const s = app.sortie;
  if (s) {
    const p = s.plane;
    const mesh = meshes[p.spec.id];
    mesh.position.copy(p.pos);
    mesh.quaternion.copy(p.quat);
    mesh.visible = cam.mode !== 'cockpit' || p.crashed;
    animateAircraft(mesh, p, app.ctl, 1 / 60);
    updateMarkers(app.markers, s, now);
    updatePapi(fields, p.pos);
    windsockToward(fields, s.wind.base);
    aimSun(sky, p.pos);
    animateSea(sea, s.wind.base, 1 / 60);
  }
  followCamera(sky, camera);
  renderer.render(scene, camera);
  if (!s || app.mode === 'campaign') { hg.clearRect(0, 0, W, H); return; }
  const p = s.plane;
  const tgt = currentTarget(s);
  let target = null, bugDeg = null;
  if (tgt) {
    const v = new THREE.Vector3(tgt.x, tgt.y + 2, tgt.z);
    const pr = project(v, W, H - Math.round(Math.min(170, H * 0.22)));
    const dist = v.distanceTo(p.pos);
    bugDeg = ((Math.atan2(tgt.x - p.pos.x, -(tgt.z - p.pos.z)) * 180) / Math.PI + 360) % 360;
    // fuel planning: time to the target at the present ground speed against the endurance left
    const gs = Math.max(8, Math.hypot(p.vel.x, p.vel.z));
    const eta = dist / gs;
    const left = endurance(p); // follows the mixture: leaning out can turn TIGHT into OK
    const fuelNote = left > eta * 1.5 ? 'FUEL OK' : left > eta ? 'FUEL TIGHT' : 'FUEL SHORT';
    const next = s.index + 1 < s.steps.length ? ` · THEN ${s.steps[s.index + 1].type.toUpperCase()}` : '';
    target = { ...pr, dist, label: tgt.label, next: `ETA ${Math.floor(eta / 60)}:${String(Math.round(eta % 60)).padStart(2, '0')} · ${fuelNote}${next}`, fuelShort: fuelNote !== 'FUEL OK' };
  }
  const fpmPt = p.airspeed > 10 && !p.onGround ? project(p.pos.clone().addScaledVector(p.vel, 6), W, H) : null;
  drawHud(hg, W, H, {
    plane: p, mission: s.mission, steps: s.steps, index: s.index, time: s.time, score: s.points,
    objective: objectiveLine(s), warnings: s.warnings, feed: app.feel.feed, now,
    checklist: s.steps.map((st, i) => (i === s.index ? objectiveLine(s) : stepLabel(st))),
    radio: s.radio && { ...s.radio, age: s.time - s.radio.t },
    weather: weatherReadout(s.wind, p),
    logbook: app.logbook ? { missions: MISSIONS, progress: app.progress, current: s.mission.id } : null,
    target, bugDeg, fpm: fpmPt && fpmPt.onScreen ? fpmPt : null, marks: mapMarks(s),
    wind: windReadout(s.wind), storm: s.mission.wind.storm, spec: { ...p.spec, stallKt: stallSpeed(p.spec, p.flaps) * 1.94384 },
    keys: 'W/S pitch · A/D roll · Q/E rudder · Shift/Ctrl throttle · F flaps · M mixture · G gear · Space brake · B release · C camera · L logbook · P pause',
  });
}

function resize() {
  const W = innerWidth, H = innerHeight;
  renderer.setSize(W, H, false);
  hudCanvas.width = W; hudCanvas.height = H;
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function frame(now) {
  requestAnimationFrame(frame);
  const W = hudCanvas.width, H = hudCanvas.height;
  if (app.mode === 'flying') {
    if (pressed('KeyP') || pressed('Escape')) { app.mode = 'paused'; screen.className = 'over'; screen.innerHTML = '<div class="pause"><h2>PAUSED</h2><p>P to resume · R to restart · M for the map</p></div>'; }
    if (pressed('KeyR')) { startMission(app.sortie.mission.id); return; }
    if (pressed('KeyL')) app.logbook = !app.logbook;
    if (pressed('KeyC')) { app.camMode = (app.camMode + 1) % CAMERA_MODES.length; cam.mode = CAMERA_MODES[app.camMode]; }
    readControls(app.ctl, app.sortie.plane, 1 / 60);
    advance(app.clock, now, tick);
    stepParticles(particles, 1 / 60);
    emitWorld(particles, app.sortie, app.markers, 1 / 60);
    updateCam(cam, app.sortie.plane, 1 / 60);
    driftClouds(sky, app.sortie.wind.base, 1 / 60);
    updateAudio(app.sortie.plane, app.sortie.warnings);
    if (app.endAt && now > app.endAt) { app.endAt = 0; showDebrief(); }
  } else if (app.mode === 'paused') {
    app.clock.last = 0;
    if (pressed('KeyP') || pressed('Escape')) { app.mode = 'flying'; screen.innerHTML = ''; screen.className = ''; }
    if (pressed('KeyR')) startMission(app.sortie.mission.id);
    if (pressed('KeyM')) showCampaign();
  } else if (app.mode === 'debrief') {
    stepParticles(particles, 1 / 60);
    emitWorld(particles, app.sortie, app.markers, 1 / 60);
    updateCam(cam, app.sortie.plane, 1 / 60);
    if (pressed('KeyR')) startMission(app.sortie.mission.id);
    else if (pressed('Enter') && app.result && app.sortie.mission.id < 12) startMission(app.sortie.mission.id + 1);
    else if (pressed('Escape')) showCampaign();
  } else if (app.mode === 'campaign') {
    // slow fly-by behind the chart
    app.idle += 1 / 60;
    camera.position.set(Math.cos(app.idle * 0.05) * 2600, 520, Math.sin(app.idle * 0.05) * 2600);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 60, 0);
    if (pressed('Enter')) { startAudio(); startMission(app.selected); }
  }
  if (app.mode !== 'shot') drawFrame(W, H, now);
}

if (params.has('shot')) {
  app.mode = 'shot';
  stageShot(params, { app, startMission, showCampaign, showDebrief, tick, drawFrame, cam, particles, emitWorld, stepParticles, updateCam, hudCanvas });
} else {
  showCampaign();
}
requestAnimationFrame(frame);
