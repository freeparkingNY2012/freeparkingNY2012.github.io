/*
 * core/math.js — small math helpers shared across core systems.
 * No browser dependencies.
 */
(function (global) {
  'use strict';

  const TAU = Math.PI * 2;

  function clamp(x, lo, hi) {
    return x < lo ? lo : x > hi ? hi : x;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function invLerp(a, b, v) {
    return b === a ? 0 : (v - a) / (b - a);
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function moveTowards(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta) return target;
    return current + Math.sign(target - current) * maxDelta;
  }

  function deg2rad(d) { return (d * Math.PI) / 180; }
  function rad2deg(r) { return (r * 180) / Math.PI; }

  // Normalize angle to (-PI, PI]
  function wrapAngle(a) {
    a = a % TAU;
    if (a <= -Math.PI) a += TAU;
    else if (a > Math.PI) a -= TAU;
    return a;
  }

  // 2D vector helpers operate on {x, y} or {x, z}. Kept generic.
  function vlen(x, y) { return Math.hypot(x, y); }

  function vnorm(x, y) {
    const l = Math.hypot(x, y) || 1;
    return { x: x / l, y: y / l };
  }

  function damp(current, target, lambda, dt) {
    // frame-rate independent exponential smoothing
    return lerp(current, target, 1 - Math.exp(-lambda * dt));
  }

  const api = {
    TAU, clamp, lerp, invLerp, smoothstep, moveTowards,
    deg2rad, rad2deg, wrapAngle, vlen, vnorm, damp,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.math = api;
})(typeof window !== 'undefined' ? window : globalThis);
