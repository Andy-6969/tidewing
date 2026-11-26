// Mission 6 · Fire Line: three brush fires on Gullhaven's hills. Skim the bay to fill the
// Pelican's belly tank, climb out heavy, and drop the load across each fire in turn.
const BAY = { x: 400, z: 2700, r: 900 };

export default {
  id: 6,
  name: 'Fire Line',
  region: 'Gullhaven',
  aircraft: 'pelican',
  weather: 'clear',
  wind: { from: 180, speed: 4 },
  start: { air: { x: -600, y: 120, z: 3300, heading: 90, speed: 48 } },
  par: 330,
  limit: 720,
  brief: 'Three fires on the ridge above town. Scoop, climb, drop. Repeat until the smoke stops.',
  tip: 'Touch the water at 55-60 kt, wings level. A full tank makes the Pelican slow to climb.',
  steps: [
    { type: 'scoop', area: BAY, need: 600 },
    { type: 'douse', fires: [{ x: -300, z: 900 }] },
    { type: 'scoop', area: BAY, need: 600 },
    { type: 'douse', fires: [{ x: 700, z: 1100 }] },
    { type: 'scoop', area: BAY, need: 600 },
    { type: 'douse', fires: [{ x: 1500, z: 800 }] },
  ],
};
