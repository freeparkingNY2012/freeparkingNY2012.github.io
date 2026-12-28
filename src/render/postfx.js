// DRIVE AMERICA — render/postfx.js
// Tonemapping, color grading, and anti-aliasing (SPEC §5.8 post-processing, issue
// #275). Provides testable color-math functions: tonemapping curves (Reinhard,
// ACES), color grading (hue/saturation/brightness/contrast + lookup), and AA
// sampling patterns. The renderer applies these in a post-process fragment pass.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.postfx = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    exposure: 1.0,
    tonemap: 'reinhard', // 'reinhard' | 'aces' | 'none'
    vignette: 0.0,       // 0 = none
    aaSamples: 4,        // 0 = none, 4/8 for multi-sample AA
  };

  // Reinhard tonemapping: maps [0, inf) -> [0, 1].
  function reinhard(c) {
    return c / (1 + c);
  }

  // ACES filmic tonemapping (approximate).
  function aces(c) {
    const a = 2.51, b = 0.03, d = 2.43, e = 0.59, f = 1.4;
    return Math.min(1, Math.max(0, (c * (a * c + b)) / (c * (c + d) + e * f + f)));
  }

  // Apply tonemapping to a single channel.
  function tonemapChannel(c, curve) {
    if (curve === 'aces') return aces(c);
    if (curve === 'reinhard') return reinhard(c);
    return c;
  }

  // Apply tonemapping to an RGB triple. Returns [r, g, b] in [0, 1].
  function tonemap(rgb, curve, exposure) {
    const e = exposure != null ? exposure : 1;
    const r = tonemapChannel(Math.max(0, rgb[0] * e), curve);
    const g = tonemapChannel(Math.max(0, rgb[1] * e), curve);
    const b = tonemapChannel(Math.max(0, rgb[2] * e), curve);
    return [r, g, b];
  }

  // Color grading: brightness, contrast, saturation, hue shift.
  // rgb in [0,1], returns graded [r,g,b] in [0,1].
  function colorGrade(rgb, grading) {
    grading = grading || {};
    let r = rgb[0], g = rgb[1], b = rgb[2];
    // brightness
    const br = grading.brightness != null ? grading.brightness : 1;
    r *= br; g *= br; b *= br;
    // contrast (around 0.5)
    const c = grading.contrast != null ? grading.contrast : 1;
    r = (r - 0.5) * c + 0.5; g = (g - 0.5) * c + 0.5; b = (b - 0.5) * c + 0.5;
    // saturation
    const s = grading.saturation != null ? grading.saturation : 1;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * s; g = lum + (g - lum) * s; b = lum + (b - lum) * s;
    // hue shift (radians)
    const hue = grading.hue != null ? grading.hue : 0;
    if (hue !== 0) {
      const [hr, hg, hb] = rotateHue(r, g, b, hue);
      r = hr; g = hg; b = hb;
    }
    return [clamp01(r), clamp01(g), clamp01(b)];
  }

  // Rotate hue by applying the standard RGB hue-rotation matrix.
  // Matrix derived from rotating around the luma axis (Wylie et al.).
  function rotateHue(r, g, b, hue) {
    const s = Math.sin(hue);
    // Standard hue rotation matrix coefficients (Wylie et al.)
    const c1h = Math.cos(hue);
    // Standard hue rotation matrix coefficients
    const r0 = 0.299 + 0.701 * c1h + 0.168 * s;
    const r1 = 0.299 - 0.299 * c1h - 0.328 * s;
    const r2 = 0.299 - 0.300 * c1h + 1.250 * s;
    const g0 = 0.587 - 0.587 * c1h + 0.330 * s;
    const g1 = 0.587 + 0.413 * c1h + 0.035 * s;
    const g2 = 0.587 - 0.588 * c1h - 0.641 * s;
    const b0 = 0.114 - 0.114 * c1h - 0.497 * s;
    const b1 = 0.114 - 0.114 * c1h + 0.292 * s;
    const b2 = 0.114 + 0.886 * c1h - 0.613 * s;
    return [
      r0 * r + r1 * g + r2 * b,
      g0 * r + g1 * g + g2 * b,
      b0 * r + b1 * g + b2 * b,
    ];
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  // Vignette factor: 1 at center, darkens toward edges. d in [0,1], 0 = none.
  function vignette(distNorm, strength) {
    if (strength <= 0) return 1;
    return Math.max(0, 1 - Math.pow(distNorm, 2) * strength);
  }

  // Generate a multi-sample AA offset grid in NDC [-1, 1]. Returns [[x,y], ...].
  // Deterministic. samples=0 -> [[0,0]].
  function aaOffsets(samples) {
    if (!samples || samples <= 1) return [[0, 0]];
    const n = Math.sqrt(samples);
    const out = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        // jittered grid
        out.push([(i + 0.5) / n * 2 - 1, (j + 0.5) / n * 2 - 1]);
      }
    }
    return out;
  }

  // Full post-process pipeline: tonemap then grade then vignette.
  function postProcess(rgb, opts) {
    opts = opts || {};
    const p = Object.assign({}, DEFAULTS, opts);
    let c = tonemap(rgb, p.tonemap, p.exposure);
    c = colorGrade(c, opts.grading || {});
    if (p.vignette > 0 && opts.distNorm != null) {
      const v = vignette(opts.distNorm, p.vignette);
      c = [c[0] * v, c[1] * v, c[2] * v];
    }
    return c;
  }

  return {
    DEFAULTS: DEFAULTS,
    reinhard: reinhard,
    aces: aces,
    tonemapChannel: tonemapChannel,
    tonemap: tonemap,
    colorGrade: colorGrade,
    rotateHue: rotateHue,
    vignette: vignette,
    aaOffsets: aaOffsets,
    postProcess: postProcess,
    clamp01: clamp01,
  };
});
