// Real-input play-test in headless Chrome: opens the campaign, clicks FLY MISSION 1, opens the
// throttle with Shift, pulls back with S at rotation speed, climbs, banks with A/D, then checks the
// game is flying the sortie (airborne, objective advanced, no page errors) and saves a frame.
//   node serve.ts 8125 &   node tools/playtest.mjs
import { openChrome } from './chrome.mjs';

const port = process.env.PORT || 8125;
const page = await openChrome({ port: 9343 });
await page.goto(`http://localhost:${port}/`);
await page.waitFor(`!!document.querySelector('#fly')`);
const box = await page.eval(`(() => { const r = document.querySelector('#fly').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
await page.click(box[0], box[1]);
await page.waitFor(`window.tidewing.mode === 'flying'`);
const state = () => page.eval(`(() => { const s = window.tidewing.sortie, p = s.plane; return { kt: Math.round(p.airspeed * 1.94), ft: Math.round(p.pos.y * 3.28), agl: Math.round((p.agl || 0) * 3.28), hdg: Math.round(p.heading * 57.3), step: s.index, ring: s.state.ring, outcome: s.outcome, cause: s.cause, thr: +window.tidewing.ctl.throttle.toFixed(2), ground: p.onGround, pitch: Math.round(p.pitch * 57.3), cp: +window.tidewing.ctl.pitch.toFixed(2) }; })()`);
await page.key('ShiftLeft', true); await page.sleep(1800); await page.key('ShiftLeft', false);
console.log('throttle up', await state());
for (let i = 0; i < 40; i++) { const s = await state(); if (s.kt >= 52) break; await page.sleep(250); }
console.log('rotate', await state());
// a pilot's rotation: back pressure for about a second, then hands off and let it fly
await page.key('KeyS', true); await page.sleep(900); await page.key('KeyS', false);
await page.sleep(7000);
const climb = await state();
console.log('climb', climb);
await page.key('KeyD', true); await page.sleep(600); await page.key('KeyD', false);
await page.sleep(2500);
const turn = await state();
console.log('after right bank', turn);
await page.shot('playtest-last.jpg', 80);
const errors = page.logs.filter((l) => l.includes('exception') || l.includes('[error]'));
const ok = !climb.ground && climb.agl > 100 && !turn.outcome && climb.step >= 1 && errors.length === 0;
console.log(ok ? 'PLAYTEST PASS' : 'PLAYTEST FAIL', errors.join('\n'));
await page.close();
process.exit(ok ? 0 : 1);
