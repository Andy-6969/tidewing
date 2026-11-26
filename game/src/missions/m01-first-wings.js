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
    // out east, round the south bay with Highcrag ahead, over the western hills, then two gates on final
    { type: 'rings', rings: ringsAlong([[1600, 300, 80], [2600, 1300, 120], [1500, 2500, 150, true], [300, 2300, 130, true], [-1100, 1900, 120, true], [-2400, 1000, 140], [-2600, -150, 110], [-1500, 300, 78, true, 90], [-900, 300, 50, true, 90]]) },
    { type: 'land', field: 'GUL' },
  ],
};
