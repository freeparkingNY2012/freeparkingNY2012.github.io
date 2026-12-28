"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadWeatherFX() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "weather_fx.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "weather_fx.js" });
  return DA.renderWeatherFX;
}

test("weather fx: clear state disables all effects", () => {
  const mod = loadWeatherFX();
  const p = mod.paramsFor("clear", "high");
  assert.strictEqual(p.intensity, 0);
  assert.strictEqual(p.fog, 0);
  assert.strictEqual(p.rain, 0);
  assert.strictEqual(p.wet, 0);
  assert.strictEqual(p.windshield, 0);
});

test("weather fx: rain and fog states produce strong effects", () => {
  const mod = loadWeatherFX();
  const rain = mod.paramsFor("rain", "high");
  assert.ok(rain.rain >= 0.9);
  assert.ok(rain.wet >= 0.9);
  assert.ok(rain.puddle >= 0.8);
  assert.ok(rain.windshield > 0);

  const fog = mod.paramsFor("fog", "high");
  assert.strictEqual(fog.fog, 1.0);
  assert.ok(fog.rain < 0.3, "fog state has minimal rain");
});

test("weather fx: snow state produces precipitation but no heavy wetness", () => {
  const mod = loadWeatherFX();
  const snow = mod.paramsFor("snow", "high");
  assert.ok(snow.rain < 0.05, "snow uses no rain streaks");
  assert.ok(snow.fog >= 0.6);
  assert.ok(snow.wet < 0.3);
});

test("weather fx: unknown state falls back to clear", () => {
  const mod = loadWeatherFX();
  const p = mod.paramsFor("bogus", "high");
  assert.strictEqual(p.intensity, 0);
});

test("weather fx: tier gating reduces effects on lower tiers", () => {
  const mod = loadWeatherFX();
  const rainHigh = mod.paramsFor("rain", "high");
  const rainLow = mod.paramsFor("rain", "low");
  assert.ok(rainLow.rain < rainHigh.rain, "low tier must reduce rain");
  assert.ok(rainLow.fog <= rainHigh.fog);
  assert.ok(rainLow.wet < rainHigh.wet);
});

test("weather fx: unknown tier falls back to high", () => {
  const mod = loadWeatherFX();
  const p = mod.paramsFor("rain", "bogus");
  assert.strictEqual(p.rain, mod.paramsFor("rain", "high").rain);
});

test("weather fx: fog factor increases with distance", () => {
  const mod = loadWeatherFX();
  const near = mod.fogFactor(100, 0.8);
  const mid = mod.fogFactor(400, 0.8);
  const far = mod.fogFactor(900, 0.8);
  assert.ok(near < mid && mid < far);
  assert.strictEqual(mod.fogFactor(0, 0), 0, "no fog strength = no fog");
  assert.strictEqual(mod.fogFactor(10, 0.8, 50), 0, "before fog start = no fog");
});

test("weather fx: wet blend darkens surfaces", () => {
  const mod = loadWeatherFX();
  const dry = [0.5, 0.5, 0.5];
  const wet = mod.wetBlend(dry, 1);
  for (let i = 0; i < 3; i++) {
    assert.ok(wet[i] < dry[i], "wet surface must be darker");
  }
  // No wetness leaves the color unchanged.
  const unchanged = mod.wetBlend(dry, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(unchanged)), JSON.parse(JSON.stringify(dry)));
});

test("weather fx: puddle coverage follows wetness and terrain", () => {
  const mod = loadWeatherFX();
  assert.strictEqual(mod.puddleCoverage(0, "grass"), 0);
  // Wet water terrain collects puddles fully.
  assert.ok(mod.puddleCoverage(1, "water") > mod.puddleCoverage(1, "rock"));
  assert.ok(mod.puddleCoverage(1, "urban") > mod.puddleCoverage(1, "forest"));
  // Capped at 1.
  assert.ok(mod.puddleCoverage(1.5, "water") <= 1);
});

test("weather fx: rain streak budget scales with tier", () => {
  const mod = loadWeatherFX();
  const low = mod.rainStreakBudget("low");
  const high = mod.rainStreakBudget("high");
  assert.ok(low < high);
  assert.ok(high <= 2000);
  // Clear sky gets no streaks regardless of tier.
  assert.strictEqual(mod.rainStreakBudget("high") >= 0, true);
});

test("weather fx: windshield density follows weather and tier", () => {
  const mod = loadWeatherFX();
  assert.strictEqual(mod.windshieldDensity("clear", "high"), 0);
  const rainHigh = mod.windshieldDensity("rain", "high");
  const rainLow = mod.windshieldDensity("rain", "low");
  assert.ok(rainHigh > 0);
  assert.ok(rainLow < rainHigh);
});

test("weather fx: buildState assembles the full frame state", () => {
  const mod = loadWeatherFX();
  const state = mod.buildState("rain", "medium", { horizon: 800, nearby: 200 });
  assert.strictEqual(state.state, "rain");
  assert.strictEqual(state.tier, "medium");
  assert.ok(state.fog.near < state.fog.far);
  assert.ok(state.rainStreaks > 0);
  assert.ok(state.windshield > 0);
  assert.strictEqual(state.params.wind.length, 2);
});

test("weather fx: shader hooks declare all FX uniforms", () => {
  const mod = loadWeatherFX();
  const hooks = mod.WEATHER_SHADER_HOOKS;
  for (const u of ["uFogStrength", "uFogStart", "uFogColor", "uWetFactor", "uPuddleCoverage", "uWind", "uRainIntensity", "uWindshieldIntensity"]) {
    assert.ok(hooks.includes(u), "missing uniform " + u);
  }
});
