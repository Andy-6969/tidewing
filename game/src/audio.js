// Every sound is synthesised with WebAudio, no files: the engine (two detuned saws through a
// low-pass whose pitch follows RPM, plus prop chop), wind rush that rises with airspeed, the stall
// horn, the ring chime, tyre chirp on touchdown, water rush when scooping, and the crash.
let ctx = null, master, engine, wind, horn;

function noiseBuffer(ac) {
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
  const eg = ctx.createGain(); eg.gain.value = 0;
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
  o1.type = o2.type = 'sawtooth';
  o1.connect(lp); o2.connect(lp); lp.connect(eg); eg.connect(master);
  o1.start(); o2.start();
  const chop = ctx.createOscillator(); chop.type = 'square';
  const chopGain = ctx.createGain(); chopGain.gain.value = 0;
  chop.connect(chopGain); chopGain.connect(eg.gain); chop.start();
  engine = { o1, o2, lp, eg, chop, chopGain };
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
  const wg = ctx.createGain(); wg.gain.value = 0;
  src.connect(bp); bp.connect(wg); wg.connect(master); src.start();
  wind = { bp, wg };
  const ho = ctx.createOscillator(); ho.type = 'square'; ho.frequency.value = 880;
  const hg = ctx.createGain(); hg.gain.value = 0;
  ho.connect(hg); hg.connect(master); ho.start();
  horn = hg;
}

export function updateAudio(plane, warnings) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const on = plane.engineOn && plane.fuel > 0 && !plane.crashed;
  const rpm = on ? 0.3 + plane.throttle * 0.7 : 0;
  engine.o1.frequency.setTargetAtTime(38 + rpm * 70, t, 0.1);
  engine.o2.frequency.setTargetAtTime(38.6 + rpm * 71, t, 0.1);
  engine.lp.frequency.setTargetAtTime(240 + rpm * 900, t, 0.1);
  engine.eg.gain.setTargetAtTime(on ? 0.12 + rpm * 0.12 : 0, t, 0.15);
  engine.chop.frequency.setTargetAtTime(20 + rpm * 60, t, 0.1);
  engine.chopGain.gain.setTargetAtTime(on ? 0.05 : 0, t, 0.1);
  const v = plane.airspeed / 60;
  wind.wg.gain.setTargetAtTime(plane.crashed ? 0 : Math.min(0.35, v * v * 0.18), t, 0.2);
  wind.bp.frequency.setTargetAtTime(500 + v * 900, t, 0.2);
  const stall = warnings.some((w) => w.id === 'STALL' || w.id === 'STALL WARNING');
  horn.gain.setTargetAtTime(stall ? 0.05 : 0, t, 0.03);
}

function blip(freq, dur, type = 'sine', vol = 0.25, slide = 0) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}

function burst(dur, freq, vol) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
}

export function playEvent(e) {
  if (!ctx) return;
  if (e.type === 'note' && (e.kind === 'ring' || e.kind === 'good')) { blip(880, 0.18, 'triangle', 0.2); setTimeout(() => blip(1320, 0.25, 'triangle', 0.18), 90); }
  else if (e.type === 'note' && e.kind === 'miss') blip(220, 0.3, 'sawtooth', 0.12, -80);
  else if (e.type === 'note' && e.kind === 'near') blip(1600, 0.12, 'square', 0.08);
  else if (e.type === 'note' && e.kind === 'water') burst(1.2, 1800, 0.3);
  else if (e.type === 'touchdown') { burst(0.25, e.water ? 2400 : 900, 0.35); blip(160, 0.2, 'sine', 0.3, -60); }
  else if (e.type === 'crash') { burst(1.8, 500, 0.8); blip(90, 1.2, 'sawtooth', 0.4, -60); }
  else if (e.type === 'complete') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'triangle', 0.18), i * 120));
  else if (e.type === 'scoop') burst(0.6, 2600, 0.2);
}
