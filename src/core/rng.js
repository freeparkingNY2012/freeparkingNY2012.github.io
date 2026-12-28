/*
 * core/rng.js — deterministic pseudo-random number generation.
 *
 * All world generation and procedural variation MUST be reproducible from a
 * seed. We use mulberry32 (fast, decent statistical quality) plus a small
 * string->seed hash so human-readable seeds are supported.
 *
 * No browser/DOM dependencies — safe to import in Node for tests.
 */
(function (global) {
  'use strict';

  function hashStringToSeed(str) {
    // FNV-1a 32-bit
    let h = 0x811c9dc5;
    str = String(str);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A small object-oriented RNG wrapping mulberry32 with helpers.
  function createRng(seed) {
    let s = seed;
    if (typeof s === 'string') s = hashStringToSeed(s);
    if (typeof s !== 'number' || !isFinite(s)) s = 0xC0FFEE;
    const next = mulberry32(s);
    return {
      seed: s,
      // float [0,1)
      next,
      // float [min,max)
      range(min, max) {
        return min + (max - min) * next();
      },
      // int [min,max] inclusive
      int(min, max) {
        return Math.floor(min + (max - min + 1) * next());
      },
      // true with probability p
      chance(p) {
        return next() < p;
      },
      // pick an element
      pick(arr) {
        return arr[Math.floor(next() * arr.length)];
      },
      // approximately normal via sum of uniforms
      gauss(mean, sd) {
        let x = 0;
        for (let i = 0; i < 4; i++) x += next();
        x = (x - 2) / 2; // ~[-1,1]
        return mean + x * sd;
      },
    };
  }

  const api = { createRng, mulberry32, hashStringToSeed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.rng = api;
})(typeof window !== 'undefined' ? window : globalThis);
