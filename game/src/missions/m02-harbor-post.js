// Mission 2 · Harbor Post: carry the morning mail across the strait to Port Amsel. Four gates
// line up the approach to runway 04; a full-stop landing delivers the bags.
import { ringsAlong } from './objectives.js';

export default {
  id: 2,
  name: 'Harbor Post',
  region: 'Port Amsel',
  aircraft: 'kestrel',
  weather: 'clear',
  wind: { from: 40, speed: 5 },
  start: { air: { x: 1300, y: 220, z: 450, heading: 70, speed: 50 } },
  par: 150,
  limit: 420,
  brief: 'The mail boat is stuck in port. Fly the bags over the strait and land on Port Amsel runway 04.',
  tip: 'Pull the power back early: the Kestrel floats a long way in ground effect.',
  steps: [
    { type: 'rings', rings: ringsAlong([[2100, 350, 150], [2600, 80, 110], [3050, -200, 75], [3640, -922, 46, true, 40]]) },
    { type: 'land', field: 'AMS' },
  ],
};
