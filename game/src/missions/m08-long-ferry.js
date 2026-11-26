// Mission 8 · Long Ferry: deliver the Sparrow to Highcrag with a third of a tank. Not enough fuel to
// go direct: land at Cinder Key, stop, refuel, then make the mountain strip. Throttle discipline
// decides whether you glide in or swim.
export default {
  id: 8,
  name: 'Long Ferry',
  region: 'Saltmere',
  aircraft: 'sparrow',
  weather: 'clear',
  wind: { from: 330, speed: 6 },
  start: { field: 'GUL', along: -560 },
  fuel: 0.34,
  par: 330,
  limit: 900,
  brief: 'Ferry flight with a 34% tank. Refuel at Cinder Key on the way, then land at Highcrag.',
  tip: 'Cruise at 60% throttle: it burns half what full power does for most of the speed.',
  steps: [
    { type: 'takeoff' },
    { type: 'refuel', field: 'CIN' },
    { type: 'takeoff' },
    { type: 'land', field: 'HCR' },
  ],
};
