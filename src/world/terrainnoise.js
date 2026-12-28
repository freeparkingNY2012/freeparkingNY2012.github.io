// DRIVE AMERICA — world/terrainnoise.js
// Terrain noise generation (SPEC §2.1/§3.2 terrain, issue #224). Reusable, deterministic
// 2D value noise with fractal Brownian motion (fBm), ridged noise, and a composite
// terrain height function that is a PURE function of (worldX, worldZ, seed) — so any
// sampling position yields the same height regardless of which chunk samples it. This
// is the single source of terrain elevation for seam-consistent heightfields.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.terrainnoise = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    octaves: 5,
    persistence: 0.5,
    lacunarity: 2.0,
    baseFreq: 0.0018,   // noise frequency at octave 0 (world units)
    amp: 50,            // base amplitude (m)
    ridges: 0.4,        // weight of ridged noise in the composite
    flat: 0.15,         // weight of plateau (flat) areas
  };

  // Create a deterministic 2D value-noise function seeded by a PRNG.
  // Returns a function (x, z) -> [-1, 1]. Hashes integer cell corners deterministically.
  function makeValueNoise(prng, gridSize) {
    const size = gridSize || 256;
    const perm = new Float32Array(size + size);
    // build a deterministic value table (wrapping index space)
    for (let i = 0; i < size + size; i++) {
      perm[i] = prng.next();
    }
    function wrap(v) { return ((v % size) + size) % size; }
    // smoothstep interpolation
    function smooth(t) { return t * t * (3 - 2 * t); }

    return function valueNoise(x, z) {
      const xi = Math.floor(x), zi = Math.floor(z);
      const xf = x - xi, zf = z - zi;
      const i0 = wrap(xi), i1 = wrap(xi + 1);
      const j0 = wrap(zi), j1 = wrap(zi + 1);
      const u = smooth(xf), v = smooth(zf);
      const n00 = perm[wrap(i0 + j0)];
      const n10 = perm[wrap(i1 + j0)];
      const n01 = perm[wrap(i0 + j1)];
      const n11 = perm[wrap(i1 + j1)];
      const top = n00 + (n10 - n00) * u;
      const bot = n01 + (n11 - n01) * u;
      return (top + (bot - top) * v) * 2 - 1; // normalize to ~[-1, 1]
    };
  }

  // Fractal Brownian motion over a noise function. Returns (x, z) -> [-1, 1].
  function makeFbm(noise, options) {
    options = options || {};
    const p = Object.assign({}, DEFAULTS, options);
    return function fbm(x, z) {
      let sum = 0, amp = 1, freq = p.baseFreq, max = 0;
      for (let o = 0; o < p.octaves; o++) {
        sum += noise(x * freq, z * freq) * amp;
        max += amp;
        amp *= p.persistence;
        freq *= p.lacunarity;
      }
      return sum / Math.max(max, 1e-6);
    };
  }

  // Ridged noise: 1 - |noise|, sharpened. Good for mountain ridges. (x,z)->[0,1].
  function makeRidged(noise) {
    return function ridged(x, z) {
      return 1 - Math.abs(noise(x, z));
    };
  }

  // Composite terrain height: a pure function of (worldX, worldZ, seed) in meters.
  // Combines fBm base with ridged mountains and flat plateau regions. Seam-consistent.
  function makeTerrainHeight(seed, options) {
    options = options || {};
    const p = Object.assign({}, DEFAULTS, options);
    const prng = DA.prng.createPRNG(seed + ':terrainnoise');
    const noise = makeValueNoise(prng, 256);
    const base = makeFbm(noise, p);
    const ridge = makeRidged(makeFbm(noise, Object.assign({}, p, { octaves: p.octaves + 1 })));

    return function terrainHeight(x, z) {
      const b = base(x, z);            // [-1, 1]
      const r = ridge(x, z);           // [0, 1]
      let h = b * p.amp;
      h += (r - 0.5) * p.amp * p.ridges * 1.4; // add ridge emphasis
      // flat plateau: where ridged noise is high, flatten toward a plateau level
      const plateau = Math.max(0, r - 0.7) / 0.3;
      h += plateau * p.amp * 0.5 * p.flat;
      return h;
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    makeValueNoise: makeValueNoise,
    makeFbm: makeFbm,
    makeRidged: makeRidged,
    makeTerrainHeight: makeTerrainHeight,
  };
});
