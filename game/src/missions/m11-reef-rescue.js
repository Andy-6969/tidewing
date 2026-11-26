// Mission 11 · Reef Rescue: a fishing boat went down on the outer reef. Put the Pelican down on the
// open water inside the rescue circle, stop, take the crew aboard, then fly them to Gullhaven.
export default {
  id: 11,
  name: 'Reef Rescue',
  region: 'Reefline',
  aircraft: 'pelican',
  weather: 'gusty',
  wind: { from: 160, speed: 6, gust: 4 },
  start: { air: { x: 400, y: 200, z: 1600, heading: 150, speed: 48 } },
  par: 280,
  limit: 720,
  brief: 'Three fishers on an upturned hull. Land on the water beside them, stop, then fly them home.',
  tip: 'Land into the wind, nose slightly up. Take off again at full power, flaps one notch.',
  steps: [
    { type: 'pickup', spot: { x: 1250, z: 3500, r: 90 } },
    { type: 'takeoff' },
    { type: 'land', field: 'GUL' },
  ],
};
