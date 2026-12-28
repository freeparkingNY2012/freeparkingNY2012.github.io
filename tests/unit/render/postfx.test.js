"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadPostFX() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "postfx.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "postfx.js" });
  return DA.renderPostFX;
}

test("postfx: filmic tonemapping compresses highlights", () => {
  const mod = loadPostFX();
  // Very bright input must map below the input value.
  const bright = mod.tonemapChannel(4.0);
  assert.ok(bright > 0 && bright < 4.0);
  // Dark values are preserved approximately.
  const dark = mod.tonemapChannel(0.05);
  assert.ok(dark > 0 && dark < 0.1);
  // Output must stay in [0, 1].
  assert.ok(bright >= 0 && bright <= 1.0);
});

test("postfx: tonemapping clamps negatives and is monotonic", () => {
  const mod = loadPostFX();
  assert.strictEqual(mod.tonemapChannel(-1), 0);
  const a = mod.tonemapChannel(0.3);
  const b = mod.tonemapChannel(0.7);
  assert.ok(b > a, "tonemapper must be monotonic");
});

test("postfx: tonemapColor applies gamma after tonemapping", () => {
  const mod = loadPostFX();
  const out = mod.tonemapColor([1.0, 1.0, 1.0]);
  for (const v of out) {
    assert.ok(v > 0 && v <= 1, "gamma-corrected value in range: " + v);
  }
  // White stays near white but never exceeds it.
  assert.ok(out[0] > 0.9);
});

test("postfx: color grading applies gains, saturation, and lift", () => {
  const mod = loadPostFX();
  const graded = mod.gradeColor([0.5, 0.5, 0.5], {
    gains: [1.2, 1.0, 0.8],
    saturation: 1.0,
    lift: [0.0, 0.0, 0.0],
  });
  assert.ok(Math.abs(graded[0] - 0.6) < 1e-9);
  assert.ok(Math.abs(graded[1] - 0.5) < 1e-9);
  assert.ok(Math.abs(graded[2] - 0.4) < 1e-9);

  // Saturation zero desaturates toward luma.
  const desat = mod.gradeColor([0.8, 0.2, 0.2], {
    gains: [1, 1, 1], saturation: 0, lift: [0, 0, 0],
  });
  const luma = 0.2126 * 0.8 + 0.7152 * 0.2 + 0.0722 * 0.2;
  for (const v of desat) {
    assert.ok(Math.abs(v - luma) < 1e-9, "desaturated channel equals luma");
  }

  // Lift raises the black point.
  const lifted = mod.gradeColor([0.1, 0.1, 0.1], {
    gains: [1, 1, 1], saturation: 1, lift: [0.1, 0.1, 0.1],
  });
  for (const v of lifted) assert.ok(Math.abs(v - 0.2) < 1e-9);
});

test("postfx: vignette darkens the corners", () => {
  const mod = loadPostFX();
  assert.strictEqual(mod.vignetteFactor(0, 0.5), 1, "center unaffected");
  const corner = mod.vignetteFactor(1, 0.5);
  assert.ok(corner < 1 && corner > 0, "corner darkened");
  // Zero strength leaves the image untouched.
  assert.strictEqual(mod.vignetteFactor(1, 0), 1);
});

test("postfx: AA method adapts to capability and tier", () => {
  const mod = loadPostFX();
  // Strong capabilities on ultra: MSAA 4x.
  const strong = {
    features: { halfFloatRenderTargets: true },
    maxTextureSize: 4096,
  };
  assert.strictEqual(mod.selectAA(strong, "ultra"), "msaa4x");
  // High tier without MSAA support: TAA.
  assert.strictEqual(mod.selectAA(strong, "high"), "tsaa");
  // Medium tier: FXAA.
  assert.strictEqual(mod.selectAA(strong, "medium"), "fxaa");
  // Low tier: FXAA regardless of capability.
  assert.strictEqual(mod.selectAA(strong, "low"), "fxaa");
  // Missing capabilities: FXAA on medium.
  assert.strictEqual(mod.selectAA(null, "medium"), "fxaa");
  assert.strictEqual(mod.selectAA({}, "high"), "tsaa");
});

test("postfx: AA methods are a valid set", () => {
  const mod = loadPostFX();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(mod.AA_METHODS)), ["none", "fxaa", "msaa4x", "tsaa"]);
  const aa = mod.selectAA({}, "low");
  assert.ok(mod.AA_METHODS.includes(aa));
});

test("postfx: pipeline order is fixed and complete", () => {
  const mod = loadPostFX();
  const pipeline = mod.buildPipeline({}, "high", null, 1.5);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(pipeline.order)), ["tonemap", "grade", "vignette", "aa"]);
  assert.strictEqual(pipeline.exposure, 1.5);
  assert.strictEqual(pipeline.aa, "tsaa");
  // Default grade is applied when null.
  assert.strictEqual(pipeline.grade.saturation, 1.0);
});

test("postfx: shader hooks declare all postfx uniforms", () => {
  const mod = loadPostFX();
  const hooks = mod.POSTFX_SHADER_HOOKS;
  for (const u of ["uExposure", "uGradeGains", "uGradeSaturation", "uGradeLift", "uVignette", "uAAMethod"]) {
    assert.ok(hooks.includes(u), "missing uniform " + u);
  }
});

test("postfx: tonemapping is deterministic", () => {
  const mod = loadPostFX();
  const c = [2.5, 0.7, 0.1];
  const a = mod.tonemapColor(c);
  const b = mod.tonemapColor(c);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
});
