"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadDynamicLights() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "dynamic_lights.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "dynamic_lights.js" });
  return DA.renderDynamicLights;
}

test("dynamic lights: budgets scale with quality tier", () => {
  const mod = loadDynamicLights();
  assert.ok(mod.UPDATE_BUDGETS.ultra.maxLights > mod.UPDATE_BUDGETS.low.maxLights);
  for (const [tier, budget] of Object.entries(mod.UPDATE_BUDGETS)) {
    assert.ok(budget.maxLights >= 1, tier + " budget");
    assert.ok(budget.probeGrid >= 4, tier + " probe grid");
  }
});

test("dynamic lights: vehicle light sources reflect state", () => {
  const mod = loadDynamicLights();
  const day = mod.vehicleLightSources({ dayFactor: 1, brake: false, turn: "none" });
  const headlights = day.filter((s) => s.name.startsWith("headlight"));
  assert.ok(headlights.every((s) => s.intensity === 0), "headlights off in daylight");

  const night = mod.vehicleLightSources({ dayFactor: 0, brake: true, turn: "left" });
  assert.ok(night.filter((s) => s.name.startsWith("headlight")).every((s) => s.active));
  assert.ok(night.filter((s) => s.name.startsWith("brake")).every((s) => s.intensity >= 0.7));
  assert.strictEqual(night.filter((s) => s.name === "turn_left")[0].intensity, 0.8);
  assert.strictEqual(night.filter((s) => s.name === "turn_right")[0].intensity, 0);
});

test("dynamic lights: all sources carry valid light parameters", () => {
  const mod = loadDynamicLights();
  const sources = mod.vehicleLightSources({ dayFactor: 0.2, brake: true, turn: "right" });
  assert.strictEqual(sources.length, 8);
  for (const s of sources) {
    assert.strictEqual(s.position.length, 3);
    assert.strictEqual(s.color.length, 3);
    assert.ok(s.range > 0);
    assert.ok(s.intensity >= 0 && s.intensity <= 1.5);
    assert.strictEqual(s.active, s.intensity > 0);
  }
});

test("dynamic lights: budget keeps the highest-intensity lights", () => {
  const mod = loadDynamicLights();
  const lights = [
    { name: "a", intensity: 0.2, position: [0, 0, 0], color: [1, 1, 1], range: 5, active: true },
    { name: "b", intensity: 0.9, position: [0, 0, 0], color: [1, 1, 1], range: 5, active: true },
    { name: "c", intensity: 0.5, position: [0, 0, 0], color: [1, 1, 1], range: 5, active: true },
    { name: "d", intensity: 0.7, position: [0, 0, 0], color: [1, 1, 1], range: 5, active: true },
  ];
  const budgeted = mod.applyBudget(lights, { maxLights: 2 });
  assert.strictEqual(budgeted.length, 2);
  assert.deepStrictEqual(budgeted.map((l) => l.name).sort(), ["b", "d"]);
});

test("dynamic lights: budget passes through when under the limit", () => {
  const mod = loadDynamicLights();
  const lights = [{ name: "a", intensity: 0.5, position: [0, 0, 0], color: [1, 1, 1], range: 5, active: true }];
  const budgeted = mod.applyBudget(lights, { maxLights: 8 });
  assert.strictEqual(budgeted.length, 1);
});

test("dynamic lights: probe grid covers the region at cell centers", () => {
  const mod = loadDynamicLights();
  const probes = mod.probeGrid(100, 4);
  assert.strictEqual(probes.length, 16);
  const step = 100 / 4;
  for (const p of probes) {
    assert.ok(p.x > -50 && p.x < 50);
    assert.ok(p.z > -50 && p.z < 50);
    // Cell centers are offset by half a step from the edges.
    assert.ok(Math.abs(((p.x + 50) % step) - step / 2) < 1e-9);
  }
});

test("dynamic lights: probe ambient is stable and deterministic", () => {
  const mod = loadDynamicLights();
  const irradiance = [
    [0.3, 0.3, 0.35], [0.3, 0.3, 0.35], [0.3, 0.3, 0.35],
  ];
  const a = mod.ambientFromProbes(irradiance, 42);
  const b = mod.ambientFromProbes(irradiance, 42);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
  // Mean plus a tiny deterministic jitter.
  const means = [0.3, 0.3, 0.35];
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(a[i] - means[i]) < 0.01);
  }
  // Different seeds perturb slightly differently.
  const c = mod.ambientFromProbes(irradiance, 43);
  assert.notDeepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(c)));
});

test("dynamic lights: empty probes return zero ambient", () => {
  const mod = loadDynamicLights();
  const a = mod.ambientFromProbes([], 1);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), [0, 0, 0]);
});

test("dynamic lights: buildVehicleLights enforces the budget", () => {
  const mod = loadDynamicLights();
  const state = { dayFactor: 0, brake: true, turn: "left" };
  const low = mod.buildVehicleLights(state, "low");
  const high = mod.buildVehicleLights(state, "high");
  assert.ok(low.active.length <= mod.UPDATE_BUDGETS.low.maxLights);
  assert.ok(high.active.length <= mod.UPDATE_BUDGETS.high.maxLights);
  assert.ok(high.active.length >= low.active.length);
  // Unknown tier falls back to high.
  const fallback = mod.buildVehicleLights(state, "bogus");
  assert.strictEqual(fallback.budget.maxLights, mod.UPDATE_BUDGETS.high.maxLights);
});

test("dynamic lights: shader hooks declare all uniforms", () => {
  const mod = loadDynamicLights();
  const hooks = mod.DYNAMIC_SHADER_HOOKS;
  for (const u of ["uDynamicLightPos", "uDynamicLightColor", "uDynamicLightIntensity", "uDynamicLightRange", "uProbeAmbient"]) {
    assert.ok(hooks.includes(u), "missing uniform " + u);
  }
});
