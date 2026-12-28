/*
 * Drive America — deterministic terrain (Task 3.2).
 * Pure math; Node-loadable.
 * Requirement IDs: WRL-3.2.07, WRL-3.2.08.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  // Gentle American hills country / plains. Roads drape over the field.
  function makeTerrain(seed) {
    var s1 = (DA.PRNG.hashStr(String(seed)) ^ 0x9e3779b9) >>> 0;
    var s2 = (s1 ^ 0x51ab3) >>> 0;

    function height(x, z) {
      var base = DA.PRNG.fbm2D(x * 0.00062, z * 0.00062, s1, 4) * 21.0;
      var detail = DA.PRNG.fbm2D(x * 0.0043, z * 0.0043, s2, 3) * 2.4;
      var micro = DA.PRNG.valueNoise2D(x * 0.021, z * 0.021, s2 ^ 977) * 0.55;
      return base + detail + micro;
    }

    function normal(x, z) {
      var e = 2.0;
      var hx = height(x + e, z) - height(x - e, z);
      var hz = height(x, z + e) - height(x, z - e);
      var n = [-hx / (2 * e), 1, -hz / (2 * e)];
      var l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]);
      return [n[0] / l, n[1] / l, n[2] / l];
    }

    // Slope in radians (approx).
    function slope(x, z) {
      var n = normal(x, z);
      return Math.acos(Math.min(1, Math.max(-1, n[1])));
    }

    return { height: height, normal: normal, slope: slope, seed: seed };
  }

  DA.makeTerrain = makeTerrain;
})();
