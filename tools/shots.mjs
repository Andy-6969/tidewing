// Takes TIDEWING's screenshots: opens each staged moment listed in shots.json in real Chrome at
// 1280x720 and saves the frame untouched (JPEG, under the 256 KiB cap) into screenshots/.
//   node serve.ts 8125 &   node tools/shots.mjs [outDir] [only]
import { readFileSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openChrome } from './chrome.mjs';

const out = process.argv[2] || 'screenshots';
const only = process.argv[3];
const port = process.env.PORT || 8125;
mkdirSync(out, { recursive: true });
const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
const page = await openChrome();
for (const shot of shots) {
  if (only && !shot.name.includes(only)) continue;
  await page.goto(`http://localhost:${port}/${shot.query}`);
  await page.waitFor(`document.title === 'shot-ready'`);
  await page.sleep(300);
  const file = join(out, shot.name);
  let q = 90;
  await page.shot(file, q);
  while (statSync(file).size > 250 * 1024 && q > 50) { q -= 6; await page.shot(file, q); }
  console.log(shot.name, statSync(file).size, 'bytes, q', q);
}
if (page.logs.length) console.log(page.logs.join('\n'));
await page.close();
