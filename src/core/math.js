// DRIVE AMERICA — core/math.js
// Vector/matrix helpers and deterministic noise (Perlin-style). (DEC-005, DEC-002)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.math = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    length: (a) => Math.hypot(a[0], a[1], a[2]),
    dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    normalize: (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };

  // Deterministic 2D value noise with smooth interpolation. Used for terrain height.
  function makeNoise(prng, gridSize) {
    gridSize = gridSize || 256;
    const perm = new Uint8Array(gridSize);
    const raw = new Uint8Array(gridSize);
    for (let i = 0; i < gridSize; i++) raw[i] = i;
    for (let i = gridSize - 1; i > 0; i--) {
      const j = Math.floor(prng.next() * (i + 1));
      const t = raw[i]; raw[i] = raw[j]; raw[j] = t;
    }
    for (let i = 0; i < gridSize; i++) perm[i] = raw[i];
    const hash2 = (ix, iz) => perm[(perm[Math.abs(ix) % gridSize] + Math.abs(iz)) % gridSize] / gridSize;
    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp1 = (a, b, t) => a + (b - a) * t;
    return function noise2(x, z) {
      const ix = Math.floor(x), iz = Math.floor(z);
      const fx = fade(x - ix), fz = fade(z - iz);
      const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
      return lerp1(lerp1(a, b, fx), lerp1(c, d, fx), fz);
    };
  }

  return { vec: V, makeNoise: makeNoise };
});
