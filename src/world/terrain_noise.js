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

  // Relief shaping constants, tuned against measured slope/height statistics
  // (see tools/terrain-stats.js): worst grade ~0.35 m/m, ~110 m of relief,
  // with enough deep basins to keep water a real class.
  const ELEV_BASE = 118;      // mean-ish land height before basins
  const ELEV_RELIEF = 92;     // amplitude of the shaped land field
  const ELEV_CONTRAST = 1.25; // fractal averages cluster near 0.5: expand
  const BASIN_DEPTH = 104;    // deepest carved basins, drives lake coverage
  const BASIN_CUT = 0.48;     // only the low part of the basin field carves
  const BASIN_SCALE = 0.0006; // ~1.7 km lattice: lakes are rare and gentle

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

    // Elevation sample in metres. Layered so the land reads as *drivable
    // countryside* rather than crags: a low-frequency regional shape carries
    // most of the relief, a medium octave adds rolls, and only a whisper of
    // high frequency adds texture. Very low frequency basins push the floor
    // under the water line so lakes and rivers still exist.
    //
    // The old single field (200 m of relief on a 250 m lattice) produced
    // slopes up to ~0.9 m/m, i.e. 40 degree cliffs every few hundred metres,
    // which no road can cross and which made the whole world look like jagged
    // dark walls.
    elevation(x, y) {
      const regional = this.fractal(x, y, 3, 0.5, 2.0, 0.0016);
      const rolls = this.fractal(x, y, 3, 0.5, 2.0, 0.0062);
      const texture = this.fractal(x + 913.5, y - 707.25, 2, 0.5, 2.0, 0.014);
      const basin = this.fractal(x - 1234.5, y + 421.75, 2, 0.5, 2.0, BASIN_SCALE);
      const carve = Math.max(0, Math.min(1, (basin - BASIN_CUT) * 2.4));
      const raw = 0.63 * regional + 0.30 * rolls + 0.07 * texture;
      const shaped = Math.max(0, Math.min(1, (raw - 0.5) * ELEV_CONTRAST + 0.5));
      return ELEV_BASE + ELEV_RELIEF * shaped - BASIN_DEPTH * carve;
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

  return { TerrainNoise, create, hashInt, ELEV_BASE, ELEV_RELIEF, ELEV_CONTRAST, BASIN_DEPTH };
})();
