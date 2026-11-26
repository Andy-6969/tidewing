// Mission 3 · Lighthouse Slalom: ten low rings weaving along Gullhaven's south shore in a gusty
// sea breeze. No landing: it is a time trial, scored on rings, bullseyes and the clock.
import { ringsAlong } from './objectives.js';

const points = [];
for (let i = 0; i < 10; i++) points.push([-1300 + i * 470, 1980 + (i % 2 ? 170 : -40), i % 3 === 0 ? 28 : 40]);

export default {
  id: 3,
  name: 'Lighthouse Slalom',
  region: 'Gullhaven',
  aircraft: 'kestrel',
  weather: 'gusty',
  wind: { from: 200, speed: 6, gust: 5 },
  start: { air: { x: -1800, y: 70, z: 1960, heading: 90, speed: 52 } },
  par: 95,
  limit: 300,
  brief: 'The lighthouse club wants a show. Ten rings, low over the water, gusts off the sea.',
  tip: 'Small inputs. Roll level before each ring, then turn.',
  steps: [{ type: 'rings', rings: ringsAlong(points, 24) }],
};
