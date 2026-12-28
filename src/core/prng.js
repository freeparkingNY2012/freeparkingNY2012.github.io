// DRIVE AMERICA — core/prng.js
// mulberry32 seeded PRNG + deterministic seed hashing. (DEC-005)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.prng = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // mulberry32: fast, uniform, 32-bit PRNG. Stateful via closure.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // FNV-1a 32-bit hash of a string → uint32. Used to turn user seeds into a PRNG seed.
  function hashSeed(str) {
    let h = 0x811c9dc5;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  // A PRNG object: deterministic output given a seed, seeded from a seed string.
  function createPRNG(seedString) {
    const seed = seedString === undefined || seedString === null ? 0 : hashSeed(seedString);
    const rand = mulberry32(seed);
    return {
      seed: seed,
      next: rand,
      // uniform in [min, max)
      range: function (min, max) { return min + rand() * (max - min); },
      // integer in [min, max] inclusive
      int: function (min, max) { return Math.floor(min + rand() * (max - min + 1)); },
      // pick an element from an array deterministically
      pick: function (arr) { return arr[Math.floor(rand() * arr.length)]; },
      // deterministic boolean, true with probability p
      chance: function (p) { return rand() < p; },
    };
  }

  return { mulberry32: mulberry32, hashSeed: hashSeed, createPRNG: createPRNG };
});
