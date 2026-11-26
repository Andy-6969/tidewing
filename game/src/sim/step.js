// Fixed-step clock: the sim always advances in 1/120 s steps however fast the display runs, so the
// flight model behaves the same at 30, 60 or 144 frames a second. Leftover time carries over and
// the renderer gets an interpolation factor. A frame never runs more than 12 steps (no spiral).
export const STEP = 1 / 120;

export function createClock() {
  return { acc: 0, last: 0, steps: 0, paused: false, slow: 1 };
}

export function advance(clock, now, tick) {
  const dt = clock.last ? Math.min(0.1, (now - clock.last) / 1000) : 0;
  clock.last = now;
  if (clock.paused) return 0;
  clock.acc += dt * clock.slow;
  let n = 0;
  while (clock.acc >= STEP && n < 12) {
    tick(STEP);
    clock.acc -= STEP;
    clock.steps++;
    n++;
  }
  if (n === 12) clock.acc = 0;
  return clock.acc / STEP;
}

// Runs a sortie forward without drawing: used by the screenshot stager and the self-test.
export function runFor(seconds, tick) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) tick(STEP);
}
