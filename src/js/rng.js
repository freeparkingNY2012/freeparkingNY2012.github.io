// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
// Deterministic seeded RNG + value noise. Pure module (no DOM) — Node-testable (Task 2.1.x).

export function hashSeed(seed) {
  if (typeof seed === 'number') return (seed >>> 0) || 1;
  const s = String(seed ?? 'drive-america');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

export class RNG {
  constructor(seed) {
    this.state = hashSeed(seed);
  }
  reseed(seed) {
    this.state = hashSeed(seed);
  }
  nextU32() {
    // mulberry32
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }
  next() {
    return this.nextU32() / 4294967296; // [0,1)
  }
  range(a, b) {
    return a + (b - a) * this.next();
  }
  int(a, b) {
    return Math.floor(this.range(a, b + 1));
  }
  chance(p) {
    return this.next() < p;
  }
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length) % arr.length];
  }
  fork(label) {
    return new RNG(this.nextU32() ^ hashSeed(label));
  }
}

// Integer-lattice hash -> [0,1). Deterministic across engines (no Math.sin hashing).
function latticeHash(ix, iy, seed) {
  let h = (seed ^ Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Seeded 2D value noise in [-1, 1].
export function makeValueNoise(seed) {
  const s = hashSeed(seed);
  return function noise2(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = smooth(fx), sy = smooth(fy);
    const v00 = latticeHash(ix, iy, s);
    const v10 = latticeHash(ix + 1, iy, s);
    const v01 = latticeHash(ix, iy + 1, s);
    const v11 = latticeHash(ix + 1, iy + 1, s);
    const top = v00 + (v10 - v00) * sx;
    const bot = v01 + (v11 - v01) * sx;
    return (top + (bot - top) * sy) * 2 - 1;
  };
}

// Fractal Brownian motion over a noise2 function.
export function fbm(noise2, x, y, octaves = 4, lacunarity = 2, gain = 0.5) {
  let amp = 1, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x * freq, y * freq);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
