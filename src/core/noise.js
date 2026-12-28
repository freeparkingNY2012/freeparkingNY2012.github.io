/*
 * core/noise.js — deterministic value noise (1D and 2D) used for terrain,
 * road curvature and elevation. Seeded so generation is reproducible.
 *
 * Value noise (not Perlin/Simplex) is chosen because it is trivially
 * deterministic, dependency-free, and adequate for terrain/road shaping.
 * (SPEC 5.1 lists Perlin/Simplex/Worley/Voronoi — these remain cataloged
 *  requirements; value noise is the implemented, measured baseline.)
 */
(function (global) {
  'use strict';

  const DA = (global.DA = global.DA || {});

  function fade(t) { return t * t * (3 - 2 * t); }

  function makeNoise1D(seed) {
    const rng = DA.rng.mulberry32(seed >>> 0);
    const N = 256;
    const g = new Float32Array(N);
    for (let i = 0; i < N; i++) g[i] = rng();
    function at(i) { return g[((i % N) + N) % N]; }
    return function (x) {
      const i = Math.floor(x);
      const f = x - i;
      return DA.math.lerp(at(i), at(i + 1), fade(f)) * 2 - 1; // [-1,1]
    };
  }

  function makeNoise2D(seed) {
    const rng = DA.rng.mulberry32(seed >>> 0);
    const N = 256;
    const g = new Float32Array(N * N);
    for (let i = 0; i < g.length; i++) g[i] = rng();
    function at(ix, iy) {
      const x = ((ix % N) + N) % N;
      const y = ((iy % N) + N) % N;
      return g[y * N + x];
    }
    return function (x, y) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const v00 = at(ix, iy), v10 = at(ix + 1, iy);
      const v01 = at(ix, iy + 1), v11 = at(ix + 1, iy + 1);
      const ux = fade(fx), uy = fade(fy);
      const a = DA.math.lerp(v00, v10, ux);
      const b = DA.math.lerp(v01, v11, ux);
      return (DA.math.lerp(a, b, uy) * 2 - 1); // [-1,1]
    };
  }

  // Fractal Brownian motion over a 1D/2D noise fn.
  function fbm1D(noise, x, octaves, lacunarity, gain) {
    octaves = octaves || 4;
    lacunarity = lacunarity || 2.0;
    gain = gain || 0.5;
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise(x * freq);
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / (norm || 1);
  }

  function fbm2D(noise, x, y, octaves, lacunarity, gain) {
    octaves = octaves || 4;
    lacunarity = lacunarity || 2.0;
    gain = gain || 0.5;
    let amp = 1, fx = x, fy = y, sum = 0, norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise(fx, fy);
      norm += amp;
      amp *= gain;
      fx *= lacunarity;
      fy *= lacunarity;
    }
    return sum / (norm || 1);
  }

  const api = { makeNoise1D, makeNoise2D, fbm1D, fbm2D, fade };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.noise = api;
})(typeof window !== 'undefined' ? window : globalThis);
