// Deterministic seeded PRNG (task 1.3.1.1).
// Implements WRL-3.2-001 (deterministic world seeds) and WRL-3.2-018 (deterministic regeneration).
// Pure JavaScript, no dependencies, no browser globals, no WebAssembly.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DriveRng = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // FNV-1a 32-bit hash of a UTF-16 string. Deterministic across engines.
  function hashString(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  // Accepts a string or number; returns an unsigned 32-bit seed.
  function toSeed(seed) {
    if (typeof seed === 'number') {
      if (!isFinite(seed)) throw new TypeError('seed must be finite');
      return (Math.floor(seed) >>> 0);
    }
    if (typeof seed === 'string') return hashString(seed);
    throw new TypeError('seed must be a string or number');
  }

  // mulberry32: small, fast, well-distributed 32-bit generator.
  function Rng(seed) {
    this._seed = toSeed(seed);
    this._state = this._seed;
  }

  // Returns a float in [0, 1).
  Rng.prototype.next = function () {
    var t = (this._state = (this._state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Returns an integer in [min, max] inclusive.
  Rng.prototype.nextInt = function (min, max) {
    if (!Number.isInteger(min) || !Number.isInteger(max)) throw new TypeError('bounds must be integers');
    if (min > max) throw new RangeError('min must be <= max');
    return min + Math.floor(this.next() * (max - min + 1));
  };

  // Derives an independent child generator for a named sub-system. The child
  // depends only on the parent's ORIGINAL seed and the label, never on how many
  // values the parent has drawn, so adding draws in one subsystem cannot shift
  // another subsystem's sequence.
  Rng.prototype.fork = function (label) {
    return new Rng((this._seed ^ hashString(String(label))) >>> 0);
  };

  return { Rng: Rng, hashString: hashString, toSeed: toSeed };
});
