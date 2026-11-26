// Mission 1 · First Wings: take off from Gullhaven, fly the nine-ring circuit round the island and
// land back where you started; the last two rings are gates on final for runway 09. Teaches
// throttle, a coordinated turn and the 3-degree approach.
import { ringsAlong } from './objectives.js';

export default {
  id: 1,
  name: 'First Wings',
  region: 'Gullhaven',
  aircraft: 'kestrel',
  weather: 'clear',
  wind: { from: 90, speed: 3 },
  start: { field: 'GUL', along: -560 },
  par: 210,
  limit: 480,
  brief: 'Circuit training. Nine rings round Gullhaven, then a full-stop landing on runway 09.',
  tip: 'Keep 60-70 kt in the turns. On final, aim for two white and two red on the PAPI.',
  steps: [
    { type: 'takeoff' },
    { type: 'rings', rings: ringsAlong([[1500, 300, 70], [2500, -400, 110], [2500, -1500, 130], [1100, -2300, 120], [-700, -1900, 140], [-1900, -700, 130], [-2600, -150, 110], [-1500, 300, 78, true, 90], [-900, 300, 50, true, 90]]) },
    { type: 'land', field: 'GUL' },
  ],
};
