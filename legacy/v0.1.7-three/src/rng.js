// Deterministic RNG + value noise. Pure, platform-independent (no three.js).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash2(x, y, seed = 0) {
  let h = seed >>> 0 ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export function smoothstep(t) { return t * t * (3 - 2 * t); }
// Value-noise terrain height, deterministic for a given world seed.
export function terrainHeight(x, z, seed = 1, scale = 0.012) {
  const gx = x * scale, gz = z * scale;
  const x0 = Math.floor(gx), z0 = Math.floor(gz);
  const fx = smoothstep(gx - x0), fz = smoothstep(gz - z0);
  const a = hash2(x0, z0, seed), b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed), d = hash2(x0 + 1, z0 + 1, seed);
  const ab = a + (b - a) * fx, cd = c + (d - c) * fx;
  let h = ab + (cd - ab) * fz; // 0..1
  // Gentle rolling hills; flattened near the spawn crossroads at origin.
  const distOrigin = Math.hypot(x, z);
  const flat = Math.min(1, distOrigin / 260);
  return (h - 0.5) * 14 * flat;
}
// District determinism: city centre -> suburb -> rural/desert/mountain by noise + radius.
export function districtAt(x, z, seed = 1) {
  const r = Math.hypot(x, z);
  const n = hash2(Math.floor(x / 420), Math.floor(z / 420), seed ^ 0x9e3779b9);
  if (r < 620) return 'city';
  if (r < 1250) return 'suburban';
  if (r < 2200) return n < 0.5 ? 'rural' : 'smalltown';
  if (n < 0.33) return 'desert';
  if (n < 0.66) return 'forest';
  return 'mountain';
}
export const ROAD_SPACING = 180; // metres between grid roads
export const CHUNK_SIZE = 360; // 2 x 2 road cells
export function chunkKeyFor(x, z) {
  return `${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`;
}
export function chunkOrigin(cx, cz) { return { x: cx * CHUNK_SIZE, z: cz * CHUNK_SIZE }; }
