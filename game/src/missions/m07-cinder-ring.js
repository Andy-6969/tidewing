// Mission 7 · Cinder Ring: the Swift racer's first outing. Nine rings spiral round the Cinder Key
// volcano and finish with a dive across the crater.
import { ringsAlong } from './objectives.js';

const C = { x: -800, z: -4900 };
const pts = [];
for (let i = 0; i < 8; i++) {
  const a = Math.PI / 2 + (i / 8) * Math.PI * 2 * 0.95;
  pts.push([C.x + Math.cos(a) * 1050, C.z + Math.sin(a) * 1000, 70 + i * 22]);
}
pts.push([C.x + 250, C.z + 150, 60]);

export default {
  id: 7,
  name: 'Cinder Ring',
  region: 'Cinder Key',
  aircraft: 'swift',
  weather: 'clear',
  wind: { from: 300, speed: 3 },
  start: { air: { x: -800, y: 260, z: -3000, heading: 300, speed: 75 } },
  par: 85,
  limit: 240,
  brief: 'Air race qualifier. Nine rings round the volcano, last one through the crater rim.',
  tip: 'The Swift rolls fast and stalls hard: never pull hard below 90 kt. Gear up (G) is worth seconds.',
  steps: [{ type: 'rings', rings: ringsAlong(pts, 30) }],
};
