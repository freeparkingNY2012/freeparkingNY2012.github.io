// Drive America — deterministic seeded PRNG. Pure; DOM-free.
// splitmix64: fast, well-distributed 64-bit generator used for all world
// generation so a seed fully determines the world (SYS-0005).
DA.rng = (function () {
  "use strict";

  function splitmix64State(seed) {
    // SplitMix64 finalizer step; returns [state, value].
    let s = (seed >>> 0) * 0x9e3779b9 >>> 0;
    s = (s + 0x9e3779b9) >>> 0;
    s = Math.imul(s ^ (s >>> 16), 0x85ebca6b) >>> 0;
    s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35) >>> 0;
    s = (s ^ (s >>> 16)) >>> 0;
    return s;
  }

  function hashSeed(str) {
    // FNV-1a over a string -> uint32. Used to derive named sub-streams.
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  class Rng {
    constructor(seed) {
      this.seed = (seed >>> 0) || 1;
      this.state = this.seed;
    }

    // Advance and return a 64-bit-quality uint32.
    next() {
      this.state = (this.state + 0x9e3779b9) >>> 0;
      let z = this.state;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
      return (z ^ (z >>> 16)) >>> 0;
    }

    // Uniform float in [0, 1).
    nextFloat() {
      return this.next() * (1 / 4294967296);
    }

    // Uniform float in [lo, hi).
    range(lo, hi) {
      return lo + this.nextFloat() * (hi - lo);
    }

    // Uniform integer in [lo, hi] inclusive.
    rangeInt(lo, hi) {
      const span = hi - lo + 1;
      return lo + (this.next() % span);
    }

    // Pick one element uniformly.
    pick(arr) {
      return arr[this.next() % arr.length];
    }

    // Bernoulli trial with probability p in [0, 1].
    chance(p) {
      return this.nextFloat() < p;
    }

    // Gaussian via Box-Muller (uses two uniforms).
    nextGaussian(mean, stddev) {
      let u = 0, v = 0;
      while (u === 0) u = this.nextFloat();
      while (v === 0) v = this.nextFloat();
      const mag = Math.sqrt(-2 * Math.log(u));
      const ang = 2 * Math.PI * v;
      return mean + stddev * mag * Math.cos(ang);
    }
  }

  function create(seed) {
    return new Rng(seed);
  }

  // Derive a named sub-stream: same master seed + name -> stable independent stream.
  function stream(seed, name) {
    const mixed = ((seed >>> 0) * 0x9e3779b1 + hashSeed(name)) >>> 0;
    return new Rng(mixed || 1);
  }

  return { Rng, create, stream, hashSeed };
})();
