// Mission 4 · Supply Drop: four crates for the Reefline camps. Release over each target circle,
// leading it by your speed: the crate keeps your momentum until its chute opens. Then land on the
// beach strip.
export default {
  id: 4,
  name: 'Supply Drop',
  region: 'Reefline',
  aircraft: 'sparrow',
  weather: 'clear',
  wind: { from: 75, speed: 4 },
  start: { air: { x: 1500, y: 260, z: 2300, heading: 150, speed: 44 } },
  par: 200,
  limit: 480,
  brief: 'Four camps on Reefline need water and radio parts. One crate per camp, then land on the beach.',
  tip: 'Fly 150-250 ft and release just before the circle passes under the nose.',
  steps: [
    { type: 'drop', targets: [{ x: 2000, z: 3950, r: 45 }, { x: 2450, z: 3750, r: 45 }, { x: 3350, z: 4350, r: 45 }, { x: 3750, z: 4000, r: 45 }] },
    { type: 'land', field: 'REF' },
  ],
};
