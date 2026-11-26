// Mission 5 · Highcrag Strip: a 520 m strip cut into the mountain at 700 ft, uphill, with a gusty
// crosswind. One gate on short final; overshoot and you meet the ridge.
import { ringsAlong } from './objectives.js';

export default {
  id: 5,
  name: 'Highcrag Strip',
  region: 'Highcrag',
  aircraft: 'sparrow',
  weather: 'gusty',
  wind: { from: 250, speed: 6, gust: 4 },
  start: { air: { x: -2250, y: 380, z: 3950, heading: 340, speed: 40 } },
  par: 120,
  limit: 360,
  brief: 'The mountain clinic needs a doctor. Short strip, uphill, wind from the left. Full flaps.',
  tip: 'Slow to 45 kt with two notches of flaps [F]. Brake [Space] the moment you touch.',
  steps: [
    { type: 'rings', rings: ringsAlong([[-2620, 2900, 330, true], [-2900, 2140, 270, true]], 28) },
    { type: 'land', field: 'HCR' },
  ],
};
