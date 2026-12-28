/*
 * Drive America — deterministic PRNG & noise (Task 2.1).
 * Pure (no browser APIs) so it is Node-loadable for determinism tests.
 * Requirement IDs: WRL-3.2.01, WRL-3.2.18, SYS-16.01, PHY-6.15.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  // mulberry32: fast, deterministic, good enough for procedural world.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // FNV-1a string hash -> uint32 seed.
  function hashStr(str) {
    var h = 2166136261 >>> 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // Deterministic integer-lattice hash -> [0,1).
  function hash2(ix, iy, seed) {
    var h = (Math.imul(ix | 0, 374761393) +
             Math.imul(iy | 0, 668265263) +
             Math.imul(seed | 0, 362437)) | 0;
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177) | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function smooth(t) { return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Value noise in [-1,1].
  function valueNoise2D(x, y, seed) {
    var ix = Math.floor(x), iy = Math.floor(y);
    var fx = x - ix, fy = y - iy;
    var v00 = hash2(ix, iy, seed) * 2 - 1;
    var v10 = hash2(ix + 1, iy, seed) * 2 - 1;
    var v01 = hash2(ix, iy + 1, seed) * 2 - 1;
    var v11 = hash2(ix + 1, iy + 1, seed) * 2 - 1;
    var ux = smooth(fx), uy = smooth(fy);
    return lerp(lerp(v00, v10, ux), lerp(v01, v11, ux), uy);
  }

  // Fractal Brownian motion in [-1,1].
  function fbm2D(x, y, seed, octaves) {
    octaves = octaves || 4;
    var amp = 1, freq = 1, sum = 0, norm = 0;
    for (var o = 0; o < octaves; o++) {
      sum += amp * valueNoise2D(x * freq, y * freq, (seed + o * 1013) | 0);
      norm += amp; amp *= 0.5; freq *= 2;
    }
    return sum / norm;
  }

  DA.PRNG = {
    mulberry32: mulberry32,
    hashStr: hashStr,
    hash2: hash2,
    valueNoise2D: valueNoise2D,
    fbm2D: fbm2D,
    rngFromSeed: function (seed) {
      var s = (typeof seed === 'string') ? hashStr(seed) : (seed >>> 0);
      return mulberry32(s);
    },
    randRange: function (rng, a, b) { return a + (b - a) * rng(); },
    randInt: function (rng, a, b) { return Math.floor(a + (b - a + 1) * rng()); }
  };
})();
