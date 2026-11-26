// The four aircraft of the Tidewing Air Post. Every number here feeds sim/flight-model.js:
// mass (kg), wing area (m^2), max static thrust (N), lift slope and stall angle, drag, roll and
// pitch rates (rad/s), fuel tank (litres) and burn at full throttle (litres per minute).
// Speeds are metres per second inside the sim; the HUD shows knots and feet.

export const FLEET = {
  kestrel: {
    id: 'kestrel',
    name: 'Kestrel T-2',
    role: 'Trainer',
    blurb: 'Forgiving high-wing trainer. Stalls gently, recovers fast.',
    colors: { body: 0xf4efe3, trim: 0xd6452b, wing: 0xf4efe3, accent: 0x23324a },
    layout: 'highwing',
    mass: 900, wingArea: 15, thrust: 3300, cruise: 46,
    clSlope: 5.0, stallAlpha: 0.27, cd0: 0.030, inducedK: 0.055,
    rollRate: 1.9, pitchRate: 1.15, yawRate: 0.55,
    vne: 78, fuel: 60, burn: 9, cargo: 0, tank: 0,
    gearHeight: 1.35,
  },
  sparrow: {
    id: 'sparrow',
    name: 'Sparrow STOL',
    role: 'Bush cargo',
    blurb: 'Fat wing, short strips, four crates in the back.',
    colors: { body: 0xf2c230, trim: 0x2b5d8a, wing: 0xf7f1dd, accent: 0x1d2433 },
    layout: 'highwing',
    mass: 1150, wingArea: 20, thrust: 4300, cruise: 42,
    clSlope: 5.3, stallAlpha: 0.30, cd0: 0.036, inducedK: 0.050,
    rollRate: 1.5, pitchRate: 1.05, yawRate: 0.5,
    vne: 70, fuel: 70, burn: 10, cargo: 4, tank: 0,
    gearHeight: 1.5,
  },
  pelican: {
    id: 'pelican',
    name: 'Pelican A-6',
    role: 'Amphibian',
    blurb: 'Floats and an 800 litre belly tank: scoop the sea, drop it on fire.',
    colors: { body: 0xe8e4da, trim: 0xe2711d, wing: 0xe8e4da, accent: 0x283a52 },
    layout: 'amphibian',
    mass: 1650, wingArea: 25, thrust: 6000, cruise: 48,
    clSlope: 5.0, stallAlpha: 0.27, cd0: 0.042, inducedK: 0.050,
    rollRate: 1.2, pitchRate: 0.9, yawRate: 0.45,
    vne: 74, fuel: 90, burn: 14, cargo: 0, tank: 800,
    gearHeight: 1.7,
  },
  swift: {
    id: 'swift',
    name: 'Swift R-9',
    role: 'Racer',
    blurb: 'Low wing, big engine, no patience. Stalls hard.',
    colors: { body: 0x2f6fd6, trim: 0xf5f1e6, wing: 0x2f6fd6, accent: 0xf2c230 },
    layout: 'lowwing',
    mass: 820, wingArea: 10.5, thrust: 5600, cruise: 68,
    clSlope: 5.4, stallAlpha: 0.24, cd0: 0.024, inducedK: 0.065,
    rollRate: 3.4, pitchRate: 1.6, yawRate: 0.7,
    vne: 120, fuel: 40, burn: 11, cargo: 0, tank: 0, retract: true,
    gearHeight: 1.2,
  },
};

export const FLEET_ORDER = ['kestrel', 'sparrow', 'pelican', 'swift'];

// Speed at which the wing just holds the aircraft up at its stall angle, flaps up (m/s).
export function stallSpeed(spec, flaps = 0) {
  const clMax = cl0Of(spec) + spec.clSlope * (spec.stallAlpha + flaps * 0.05);
  return Math.sqrt((spec.mass * 9.81) / (0.5 * 1.225 * spec.wingArea * clMax));
}

// Zero-angle lift coefficient chosen so the aircraft cruises level at spec.cruise.
export function cl0Of(spec) {
  return (spec.mass * 9.81) / (0.5 * 1.225 * spec.cruise * spec.cruise * spec.wingArea);
}
