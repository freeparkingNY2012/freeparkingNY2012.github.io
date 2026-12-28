// DRIVE AMERICA — world/heightfield.js
// Heightfield and chunk terrain data (SPEC §3.2 terrain/elevation/grade generation,
// issue #226). Each chunk produces a deterministic 2D height grid with elevation
// regimes and grade (slope) data. Seam-consistent: heights are derived from a pure
// function of position/seed, so adjacent chunks agree at their shared boundary.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.heightfield = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    resolution: 32,        // grid cells per chunk edge
    terrainAmp: 50,        // base amplitude (m)
    terrainScale: 0.0018,  // noise frequency
    octaves: 4,            // fBm octaves
    persistence: 0.5,      // amplitude falloff per octave
    lacunarity: 2.0,       // frequency growth per octave
    elevationRegimes: [    // regional elevation bands (m), deterministic by position
      { min: -40, max: 0, amp: 18, freq: 0.0004 },
      { min: 0, max: 60, amp: 35, freq: 0.0007 },
      { min: 60, max: 140, amp: 55, freq: 0.0011 },
    ],
  };

  // Build a noise function from a PRNG (deterministic per seed).
  function makeTerrainNoise(prng, gridSize) {
    return DA.math.makeNoise(prng, gridSize || 256);
  }

  // Generate a heightfield for a chunk. Returns {cx, cz, bounds, resolution,
  // heights: Float32Array(res*res), grades: Float32Array(res*res)} where heights
  // are in meters and grades are slope magnitude (rise/run).
  function generateHeightfield(chunk, options) {
    options = options || {};
    const p = Object.assign({}, DEFAULTS, options);
    const seed = options.seed || 'drive-america';
    const res = p.resolution;
    const b = chunk.bounds;

    // Global terrain height function: seeded only by the world seed (NOT per-chunk),
    // so the height at any world position is a pure function of (x, z, seed). This
    // makes the heightfield seam-consistent: adjacent chunks sample the same field.
    const terrainHeight = DA.terrainnoise.makeTerrainHeight(seed, p);
    // Regional regime noise: one shared noise function, not rebuilt per cell.
    const regimeNoise = DA.terrainnoise.makeValueNoise(DA.prng.createPRNG(seed + ':regime'), 256);

    const heights = new Float32Array(res * res);
    const grades = new Float32Array(res * res);
    const stepX = (b.maxX - b.minX) / (res - 1);
    const stepZ = (b.maxZ - b.minZ) / (res - 1);

    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) {
        const x = b.minX + i * stepX;
        const z = b.minZ + j * stepZ;
        // Seam-consistent detail elevation from the global terrain-noise field.
        const detail = terrainHeight(x, z);
        // Regional elevation regimes (low-frequency) shift the detail band.
        let regime = 0;
        for (const reg of p.elevationRegimes) {
          const n = regimeNoise(x * reg.freq, z * reg.freq);
          regime += (reg.min + n * (reg.max - reg.min)) * 0.11;
        }
        const h = detail + regime;
        heights[j * res + i] = h;
      }
    }

    // Compute grades (slope magnitude) via finite differences.
    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) {
        const h0 = heights[j * res + i];
        const hx = i < res - 1 ? heights[j * res + (i + 1)] : h0;
        const hz = j < res - 1 ? heights[(j + 1) * res + i] : h0;
        const dzx = Math.abs(hx - h0) / stepX;
        const dzz = Math.abs(hz - h0) / stepZ;
        grades[j * res + i] = Math.hypot(dzx, dzz);
      }
    }

    return {
      cx: chunk.cx, cz: chunk.cz,
      bounds: { minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ },
      resolution: res,
      stepX: stepX, stepZ: stepZ,
      heights: heights,
      grades: grades,
    };
  }

  // Sample a heightfield at a world position (bilinear interpolation).
  function sampleHeightfield(hf, x, z) {
    const res = hf.resolution;
    const b = hf.bounds;
    // clamp to bounds
    const cx = Math.max(0, Math.min(res - 1, (x - b.minX) / hf.stepX));
    const cz = Math.max(0, Math.min(res - 1, (z - b.minZ) / hf.stepZ));
    const i = Math.floor(cx), j = Math.floor(cz);
    const fx = cx - i, fz = cz - j;
    const i0 = Math.min(res - 1, i), j0 = Math.min(res - 1, j);
    const i1 = Math.min(res - 1, i + 1), j1 = Math.min(res - 1, j + 1);
    const h00 = hf.heights[j0 * res + i0];
    const h10 = hf.heights[j0 * res + i1];
    const h01 = hf.heights[j1 * res + i0];
    const h11 = hf.heights[j1 * res + i1];
    const h0 = h00 * (1 - fx) + h10 * fx;
    const h1 = h01 * (1 - fx) + h11 * fx;
    return h0 * (1 - fz) + h1 * fz;
  }

  return { DEFAULTS: DEFAULTS, generateHeightfield: generateHeightfield, sampleHeightfield: sampleHeightfield };
});
