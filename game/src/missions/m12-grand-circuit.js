// Mission 12 · Grand Circuit: the Saltmere Cup. Twelve rings round all five islands in the Swift,
// on a fuel load that leaves no room for a wide turn, round a storm cell sitting inside the loop,
// finishing with a landing at Gullhaven.
import { ringsAlong } from './objectives.js';

export default {
  id: 12,
  name: 'Grand Circuit',
  region: 'Saltmere',
  aircraft: 'swift',
  weather: 'clear',
  // a storm cell squats inside the loop: cutting the inner corners costs airframe at race speed
  wind: { from: 270, speed: 5, gust: 3, storm: { x: 500, z: 2200, r: 900 } },
  start: { field: 'GUL', along: -560 },
  fuel: 0.85,
  par: 300,
  limit: 600,
  brief: 'The Saltmere Cup. Twelve rings, five islands, one tank. Finish with a landing on Gullhaven 09.',
  tip: 'Gear up (G) after lift-off and lean the mixture (M) on the long legs, or the tank runs dry past Cinder Key. Gear down before Gullhaven: a belly landing ends the cup.',
  steps: [
    { type: 'takeoff' },
    { type: 'rings', rings: ringsAlong([[1700, 200, 100], [3300, -900, 120], [4600, -2600, 120], [3600, 1600, 90], [2600, 3600, 70], [1200, 4300, 60], [-1600, 3600, 80], [-2600, 2400, 160], [-4100, 600, 300], [-2400, -2600, 160], [-900, -3900, 200], [-1700, 300, 90]], 32) },
    { type: 'land', field: 'GUL' },
  ],
};
