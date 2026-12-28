// Drive America — tonemapping, color grading, and AA (task 3.7.1.1).
// Filmic tonemapping, color-grading parameters, and anti-aliasing method
// selection by capability. DOM-free math + shader sources.
DA.renderPostFX = (function () {
  "use strict";

  // Filmic tonemapper (ACES-like approximation) on a linear color.
  function tonemapFilmic(c) {
    // ACES filmic curve: maps high dynamic range to displayable range.
    const a = 2.51;
    const b = 0.03;
    const dd = 2.43;
    const e = 0.59;
    const f = 0.14;
    return (c * (a * c + b)) / (c * (dd * c + e) + f);
  }

  function tonemapChannel(v) {
    // Clamp negative inputs to zero before the curve.
    return Math.max(0, tonemapFilmic(Math.max(0, v)));
  }

  // Convert a linear color through the tonemapper into gamma-corrected sRGB.
  function tonemapColor(linear) {
    return [
      Math.pow(tonemapChannel(linear[0]), 1 / 2.2),
      Math.pow(tonemapChannel(linear[1]), 1 / 2.2),
      Math.pow(tonemapChannel(linear[2]), 1 / 2.2),
    ];
  }

  // Color grading: per-channel gain, saturation, and a lift (black point).
  const GRADE_DEFAULT = {
    gains: [1.0, 1.0, 1.0],
    saturation: 1.0,
    lift: [0.0, 0.0, 0.0],
    vignette: 0.0,
  };

  function gradeColor(linear, grade) {
    const g = grade || GRADE_DEFAULT;
    // Apply per-channel gain and lift.
    const graded = [
      linear[0] * g.gains[0] + g.lift[0],
      linear[1] * g.gains[1] + g.lift[1],
      linear[2] * g.gains[2] + g.lift[2],
    ];
    // Saturation: mix toward the luma.
    const luma = 0.2126 * graded[0] + 0.7152 * graded[1] + 0.0722 * graded[2];
    const sat = g.saturation === undefined ? 1.0 : g.saturation;
    return [
      luma + (graded[0] - luma) * sat,
      luma + (graded[1] - luma) * sat,
      luma + (graded[2] - luma) * sat,
    ];
  }

  // Vignette factor at normalized screen position (0..1 from center).
  function vignetteFactor(dist, strength) {
    const s = strength === undefined ? 0 : strength;
    if (s <= 0) return 1;
    return Math.max(0, 1 - s * Math.pow(dist, 2.2));
  }

  // Anti-aliasing method selection by capability and quality tier.
  // capabilities: { features: { ... }, maxTextureSize }.
  const AA_METHODS = ["none", "fxaa", "msaa4x", "tsaa"];

  function selectAA(capabilities, tier) {
    const features = (capabilities && capabilities.features) || {};
    const maxTex = (capabilities && capabilities.maxTextureSize) || 0;
    const quality = tier === undefined ? "high" : tier;

    // MSAA 4x requires multisampled render targets (large texture budget).
    if (quality === "ultra" && maxTex >= 4096 && features.halfFloatRenderTargets) {
      return "msaa4x";
    }
    if (quality === "high" || quality === "ultra") {
      return "tsaa";
    }
    if (quality === "medium") {
      return "fxaa";
    }
    // Low tier or missing capabilities: cheapest option.
    return "fxaa";
  }

  // Build the full postfx pipeline state for a frame.
  // Returns the ordered chain of operations with their parameters.
  function buildPipeline(capabilities, tier, grade, exposure) {
    return {
      order: ["tonemap", "grade", "vignette", "aa"],
      exposure: exposure === undefined ? 1.0 : exposure,
      grade: grade || GRADE_DEFAULT,
      aa: selectAA(capabilities, tier),
      aaMethods: AA_METHODS,
    };
  }

  // Shader hooks for the postfx chain.
  const POSTFX_SHADER_HOOKS = `
    uniform float uExposure;
    uniform vec3 uGradeGains;
    uniform float uGradeSaturation;
    uniform vec3 uGradeLift;
    uniform float uVignette;
    uniform int uAAMethod;
  `;

  return {
    GRADE_DEFAULT, AA_METHODS,
    tonemapFilmic, tonemapChannel, tonemapColor,
    gradeColor, vignetteFactor,
    selectAA, buildPipeline, POSTFX_SHADER_HOOKS,
  };
})();
