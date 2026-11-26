// Mission 10 · Volcano Survey: the observatory wants photos of five vents on Cinder Key, each taken
// below 300 ft over the mark, at dusk. Then land on the island strip.
export default {
  id: 10,
  name: 'Volcano Survey',
  region: 'Cinder Key',
  aircraft: 'kestrel',
  weather: 'dusk',
  wind: { from: 300, speed: 4 },
  start: { air: { x: -200, y: 300, z: -3100, heading: 330, speed: 48 } },
  par: 240,
  limit: 600,
  brief: 'Five vents, five photos, each from below 300 ft. The crater floor is the last one.',
  tip: 'The camera fires on its own when you pass over a mark low enough.',
  steps: [
    { type: 'photo', maxAgl: 300, marks: [{ name: 'VENT A', x: -1550, z: -4500 }, { name: 'VENT B', x: -1350, z: -5650 }, { name: 'VENT C', x: -250, z: -5550 }, { name: 'VENT D', x: 50, z: -4750 }, { name: 'CRATER', x: -800, z: -4900 }] },
    { type: 'land', field: 'CIN' },
  ],
};
