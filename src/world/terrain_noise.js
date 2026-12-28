// Drive America — terrain noise generation (task 2.1.1.1).
// Deterministic seeded value noise with fractal octaves and grade sampling.
// Pure; DOM-free. Every value derives from the master seed.
DA.terrainNoise = (function () {
  "use strict";

  // Salted 32-bit integer hash for lattice points. Deterministic for a seed.
  function hashInt(seed, x, y) {
    let h = (seed >>> 0) ^ (Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(y | 0, 0x85ebca6b));
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 13), 0x85ebca6b);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296; // [0, 1)
  }

  function smooth(t) { return t * t * (3 - 2 * t); }

  class TerrainNoise {
    constructor(seed) {
      this.seed = (seed >>> 0) || 1;
    }

    // 2D value noise in [0, 1].
    noise2(x, y) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const sx = smooth(fx), sy = smooth(fy);
      const a = hashInt(this.seed, ix, iy);
      const b = hashInt(this.seed, ix + 1, iy);
      const c = hashInt(this.seed, ix, iy + 1);
      const d = hashInt(this.seed, ix + 1, iy + 1);
      const top = a + (b - a) * sx;
      const bottom = c + (d - c) * sx;
      return top + (bottom - top) * sy;
    }

    // Fractal (fBm) noise with octaves. Returns [0, 1]-ish bounded value.
    fractal(x, y, octaves, persistence, lacunarity, scale) {
      octaves = octaves || 5;
      persistence = persistence === undefined ? 0.5 : persistence;
      lacunarity = lacunarity || 2.0;
      scale = scale || 1;
      let total = 0;
      let amplitude = 1;
      let frequency = scale;
      let maxAmp = 0;
      for (let i = 0; i < octaves; i++) {
        total += this.noise2(x * frequency, y * frequency) * amplitude;
        maxAmp += amplitude;
        amplitude *= persistence;
        frequency *= lacunarity;
      }
      return maxAmp > 0 ? total / maxAmp : 0;
    }

    // Elevation sample in meters-ish units: fractal field over a plausible
    // band. The lowest band of this field is the water/wetland class.
    elevation(x, y) {
      const e = this.fractal(x, y, 5, 0.5, 2.0, 0.004);
      return 200 * e + 40;
    }

    // Grade (slope) via finite differences of elevation, in radians.
    grade(x, y, delta) {
      delta = delta || 1.5;
      const dx = (this.elevation(x + delta, y) - this.elevation(x - delta, y)) / (2 * delta);
      const dy = (this.elevation(x, y + delta) - this.elevation(x, y - delta)) / (2 * delta);
      return Math.atan2(Math.sqrt(dx * dx + dy * dy), 1);
    }
  }

  function create(seed) {
    return new TerrainNoise(seed);
  }

  return { TerrainNoise, create, hashInt };
})();
