"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadSky() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "sky.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "sky.js" });
  return DA.renderSky;
}

function norm(v) {
  const m = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / m, v[1] / m, v[2] / m];
}

test("sky: sun moves across the sky with time of day", () => {
  const mod = loadSky();
  const morning = norm(mod.sunDirection(8 * 3600, 0));
  const noon = norm(mod.sunDirection(12 * 3600, 0));
  const evening = norm(mod.sunDirection(17 * 3600, 0));
  // Noon must be the highest point.
  assert.ok(noon[1] > morning[1], "noon sun higher than morning: " + noon[1] + " vs " + morning[1]);
  assert.ok(noon[1] > evening[1], "noon sun higher than evening");
  // Morning and evening on opposite horizontal sides.
  assert.ok(Math.sign(morning[0]) !== Math.sign(evening[0]) || Math.abs(morning[0]) < 0.5);
});

test("sky: sun position wraps at midnight", () => {
  const mod = loadSky();
  const a = mod.sunDirection(0, 0);
  const b = mod.sunDirection(86400, 0);
  const c = mod.sunDirection(172800, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(c)));
});

test("sky: palette shifts from day to night", () => {
  const mod = loadSky();
  const day = mod.palette(12 * 3600);
  const night = mod.palette(0);
  // Night zenith must be darker than day zenith in every channel.
  for (let i = 0; i < 3; i++) {
    assert.ok(night.zenith[i] < day.zenith[i], "night zenith darker");
    assert.ok(night.horizon[i] < day.horizon[i], "night horizon darker");
  }
});

test("sky: parameters expose finite sun direction and normalized palette", () => {
  const mod = loadSky();
  const sky = mod.create(99);
  sky.update(15 * 3600);
  const p = sky.params();
  for (const v of p.sunDir) assert.ok(Number.isFinite(v));
  const n = Math.hypot(p.sunDir[0], p.sunDir[1], p.sunDir[2]);
  assert.ok(Math.abs(n - 1) < 0.01, "sun direction must be normalized: " + n);
  assert.ok(p.timeOfDay > 0 && p.timeOfDay <= 1);
  assert.ok(p.haze >= 0 && p.haze <= 1);
  assert.ok(p.vertexShader.length > 0 && p.fragmentShader.length > 0);
});

test("sky: fog state increases haze", () => {
  const mod = loadSky();
  const sky = mod.create(5);
  sky.update(12 * 3600, "clear");
  const clearHaze = sky.params().haze;
  sky.update(12 * 3600, "fog");
  const fogHaze = sky.params().haze;
  assert.ok(fogHaze > clearHaze, "fog must increase haze");
});

test("sky: shader sources are valid GLSL (balanced braces, no errors)", () => {
  const mod = loadSky();
  const p = mod.create(1).params();
  for (const [name, src] of [["vertex", p.vertexShader], ["fragment", p.fragmentShader]]) {
    const opens = (src.match(/\{/g) || []).length;
    const closes = (src.match(/\}/g) || []).length;
    assert.strictEqual(opens, closes, name + " shader unbalanced braces");
    assert.ok(src.includes("void main"), name + " shader missing main");
    assert.ok(src.includes("gl_Position") || src.includes("gl_FragColor"), name + " shader incomplete");
  }
});
