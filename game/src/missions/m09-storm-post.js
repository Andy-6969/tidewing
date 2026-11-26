// Mission 9 · Storm Post: three mail drops under a squall line between Gullhaven and Port Amsel.
// Inside the storm cell the air shoves you about, and flying it fast cracks the airframe.
export default {
  id: 9,
  name: 'Storm Post',
  region: 'Port Amsel',
  aircraft: 'sparrow',
  weather: 'storm',
  wind: { from: 210, speed: 8, gust: 6, storm: { x: 2700, z: -900, r: 1300 } },
  start: { air: { x: 900, y: 240, z: 200, heading: 60, speed: 44 } },
  par: 260,
  limit: 600,
  brief: 'Squall over the strait. Three villages still want their post. Then land at Port Amsel.',
  tip: 'Slow down in the cell (under 55 kt). The damage gauge climbs if you rush it.',
  steps: [
    { type: 'drop', targets: [{ x: 1900, z: -500, r: 50 }, { x: 3350, z: -1450, r: 50 }, { x: 4900, z: -2000, r: 50 }] },
    { type: 'land', field: 'AMS' },
  ],
};
