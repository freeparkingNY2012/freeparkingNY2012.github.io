"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadWeather() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "weather.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA.weather;
}

test("weather: initial state is deterministic per seed", () => {
  const mod = loadWeather();
  const a = mod.create(2024);
  const b = mod.create(2024);
  assert.strictEqual(a.state, b.state);
  assert.ok(Math.abs(a.intensity - b.intensity) < 1e-9);
  assert.ok(Math.abs(a.temperature - b.temperature) < 1e-9);
  assert.ok(Math.abs(a.wind.speed - b.wind.speed) < 1e-9);
});

test("weather: states are valid and intensities bounded", () => {
  const mod = loadWeather();
  for (let seed = 1; seed <= 50; seed++) {
    const w = mod.create(seed);
    assert.ok(["clear", "cloudy", "rain", "fog", "snow"].includes(w.state));
    assert.ok(w.intensity >= 0 && w.intensity <= 1);
    assert.ok(w.temperature >= -8 && w.temperature <= 34);
    assert.ok(w.wind.speed >= 0);
  }
});

test("weather: clear state has no precipitation and zero intensity", () => {
  const mod = loadWeather();
  const w = mod.create(31);
  if (w.state === "clear") {
    assert.strictEqual(w.intensity, 0);
    assert.strictEqual(w.isPrecipitating(), false);
  }
});

test("weather: time advances and wraps at a day", () => {
  const mod = loadWeather();
  const w = mod.create(5, 0);
  w.advance(3600);
  assert.ok(w.time > 0);
  w.advance(86400 * 2);
  assert.ok(w.time >= 0 && w.time < 86400);
});

test("weather: day factor follows the sun", () => {
  const mod = loadWeather();
  const w = mod.create(7, 12 * 3600); // noon
  assert.ok(w.dayFactor() > 0.9);
  w.time = 0; // midnight
  assert.ok(w.dayFactor() < 0.1);
  w.time = 6 * 3600; // sunrise boundary
  assert.ok(w.dayFactor() < 0.5);
});

test("weather: transitions are deterministic for a seed", () => {
  const mod = loadWeather();
  const a = mod.create(888);
  const b = mod.create(888);
  for (let i = 0; i < 10; i++) {
    a.advance(150, 120);
    b.advance(150, 120);
  }
  assert.strictEqual(a.state, b.state);
  assert.strictEqual(a.time, b.time);
});

test("weather: surface wetness follows precipitation", () => {
  const mod = loadWeather();
  const w = mod.create(66);
  // Rain wets the surface immediately.
  w.state = "rain";
  w.intensity = 0.8;
  assert.ok(w.surfaceWetness() > 0.5);
  // Wetness is integrated, not instantaneous: clearing the sky does not dry
  // the road in the same frame (that is what makes the wet sheen persist).
  w.state = "clear";
  w.intensity = 0;
  assert.ok(w.surfaceWetness() > 0.1, "residual wetness should linger");
  // advance(seconds, transitionInterval): pin the interval so the dry-down is
  // measuring the wetness integrator and not a random weather change.
  for (let i = 0; i < 40; i++) w.advance(30, 1e9);
  assert.ok(w.surfaceWetness() < 0.05, "road must dry out over time: " + w.surfaceWetness());
  // A dry world starts dry.
  const dry = mod.create(66);
  dry.setWeather("clear", 0);
  dry.advance(600, 1e9);
  assert.ok(dry.surfaceWetness() < 0.05, "clear weather should not accumulate wetness");
});
