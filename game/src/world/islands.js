// The Saltmere Archipelago: five islands, five airfields, one active volcano. The terrain height
// at any point is a sum of island domes shaped by fractal noise, flattened under each runway.
// Plain numbers only (metres, x east, z south, y up) so the sim and the map can both use it.

export const WORLD_SIZE = 14000; // metres across; the sea runs on past it

export const ISLANDS = [
  { name: 'Gullhaven', x: 0, z: 0, rx: 2600, rz: 1900, peak: 260, rough: 0.55 },
  { name: 'Highcrag', x: -3300, z: 900, rx: 1500, rz: 2300, peak: 720, rough: 0.9 },
  { name: 'Port Amsel', x: 4300, z: -1700, rx: 1700, rz: 1200, peak: 180, rough: 0.45 },
  { name: 'Cinder Key', x: -800, z: -4900, rx: 1500, rz: 1400, peak: 640, rough: 0.7, volcano: true },
  { name: 'Reefline', x: 2800, z: 4100, rx: 1300, rz: 700, peak: 70, rough: 0.3 },
];

// Runways: centre, heading (deg, 0 = north), length and width (m). Elevation is set by the flat pad.
export const AIRFIELDS = [
  { id: 'GUL', name: 'Gullhaven Intl', x: 200, z: 300, heading: 90, length: 1400, width: 46, elev: 12, home: true },
  { id: 'AMS', name: 'Port Amsel', x: 4250, z: -1650, heading: 40, length: 900, width: 26, elev: 9 },
  { id: 'HCR', name: 'Highcrag Strip', x: -3150, z: 1450, heading: 340, length: 520, width: 18, elev: 214, corridor: 0 },
  { id: 'CIN', name: 'Cinder Key', x: -300, z: -4300, heading: 120, length: 700, width: 22, elev: 22 },
  { id: 'REF', name: 'Reefline Beach', x: 2800, z: 4150, heading: 75, length: 600, width: 20, elev: 4 },
];

export const SEA_LEVEL = 0;

function hash(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function fbm(x, z, octaves = 5) {
  let sum = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

function islandHeight(isl, x, z) {
  const dx = (x - isl.x) / isl.rx, dz = (z - isl.z) / isl.rz;
  const d = Math.sqrt(dx * dx + dz * dz);
  const n = fbm(x / 900 + isl.x * 0.001, z / 900 + isl.z * 0.001);
  const edge = 1 - d + (n - 0.5) * 0.7;
  if (edge <= -0.2) return -40;
  const dome = Math.max(0, edge);
  let h = isl.peak * Math.pow(dome, 1.6) * (0.6 + isl.rough * fbm(x / 420, z / 420, 4));
  if (isl.volcano) {
    const crater = Math.exp(-(d * d) / 0.012);
    h -= crater * isl.peak * 0.35;
  }
  return h + edge * 30 - 6;
}

function runwayPad(field, x, z) {
  const { along, across } = runwayFrame(field, x, z);
  const halfL = field.length / 2 + 120, halfW = field.width / 2 + 60;
  const ox = Math.max(0, Math.abs(along) - halfL), oz = Math.max(0, Math.abs(across) - halfW);
  const out = Math.sqrt(ox * ox + oz * oz);
  return { blend: Math.max(0, 1 - out / 220), along, across };
}

// Terrain height in metres at a world point (negative = sea floor).
export function heightAt(x, z) {
  let h = -40;
  for (const isl of ISLANDS) h = Math.max(h, islandHeight(isl, x, z));
  for (const f of AIRFIELDS) {
    const pad = runwayPad(f, x, z);
    if (pad.blend > 0) {
      const t = pad.blend * pad.blend * (3 - 2 * pad.blend);
      h = h * (1 - t) + f.elev * t;
    }
    // approach corridor: past each threshold the ground is held under a 1.4-degree slope, so a
    // 3-degree approach always clears it (a cleared valley through the hills, not a wall)
    const len = f.corridor ?? 1700;
    const beyond = Math.abs(pad.along) - f.length / 2;
    if (len > 0 && beyond > 0 && beyond < len && Math.abs(pad.across) < 260) {
      const cap = f.elev + beyond * 0.025;
      if (h > cap) {
        const side = Math.min(1, (260 - Math.abs(pad.across)) / 120) * Math.min(1, (len - beyond) / 300);
        h = h * (1 - side) + cap * side;
      }
    }
  }
  return h;
}

// Where a point sits relative to a runway: along/across in metres from its centre.
export function runwayFrame(field, x, z) {
  const a = (field.heading * Math.PI) / 180;
  const ax = Math.sin(a), az = -Math.cos(a);
  const dx = x - field.x, dz = z - field.z;
  return { along: dx * ax + dz * az, across: dx * -az + dz * ax };
}

export function fieldById(id) {
  return AIRFIELDS.find((f) => f.id === id);
}

export function nearestIsland(x, z) {
  let best = ISLANDS[0], bd = Infinity;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < bd) { bd = d; best = isl; }
  }
  return best;
}
