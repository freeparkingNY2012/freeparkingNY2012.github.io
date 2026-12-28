"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadThermal() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "thermal.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "thermal.js" });
  return DA.vehicleThermal;
}

function thermal(overrides) {
  return loadThermal().createThermal(overrides);
}

test("thermal: initial temperatures are at ambient", () => {
  const mod = loadThermal();
  const t = thermal();
  assert.strictEqual(t.engine.temperature, t.engine.ambient);
  assert.strictEqual(t.brakes.temperature, t.brakes.ambient);
  assert.strictEqual(t.tires.temperature, t.tires.ambient);
});

test("thermal: engine heats up under load", () => {
  const mod = loadThermal();
  const t = thermal();
  const before = t.engine.temperature;
  for (let i = 0; i < 600; i++) {
    mod.updateEngine(t, 1 / 60, 4000, 250, true);
  }
  assert.ok(t.engine.temperature > before, "engine warms under load");
});

test("thermal: engine cools when stopped", () => {
  const mod = loadThermal();
  const t = thermal();
  for (let i = 0; i < 600; i++) mod.updateEngine(t, 1 / 60, 4000, 250, true);
  const hot = t.engine.temperature;
  for (let i = 0; i < 1200; i++) mod.updateEngine(t, 1 / 60, 0, 0, false);
  assert.ok(t.engine.temperature < hot, "engine cools when off");
  assert.ok(t.engine.temperature >= t.engine.ambient - 1e-9, "never below ambient");
});

test("thermal: engine temperature converges stably", () => {
  const mod = loadThermal();
  const t = thermal();
  let prev = 0;
  for (let i = 0; i < 3000; i++) {
    mod.updateEngine(t, 1 / 60, 3500, 220, true);
    assert.ok(Number.isFinite(t.engine.temperature));
    // Convergence: the change per step shrinks over time.
    if (i > 2000) {
      assert.ok(Math.abs(t.engine.temperature - prev) < 1.0, "converging: " + (t.engine.temperature - prev));
    }
    prev = t.engine.temperature;
  }
});

test("thermal: brake temperature rises under heavy braking", () => {
  const mod = loadThermal();
  const t = thermal();
  for (let i = 0; i < 600; i++) {
    mod.updateBrakes(t, 1 / 60, 800, 30);
  }
  assert.ok(t.brakes.temperature > t.brakes.ambient);
});

test("thermal: brakes cool at rest", () => {
  const mod = loadThermal();
  const t = thermal();
  for (let i = 0; i < 600; i++) mod.updateBrakes(t, 1 / 60, 800, 30);
  const hot = t.brakes.temperature;
  for (let i = 0; i < 1800; i++) mod.updateBrakes(t, 1 / 60, 0, 0);
  assert.ok(t.brakes.temperature < hot);
  assert.ok(t.brakes.temperature >= t.brakes.ambient - 1e-9);
});

test("thermal: tire temperature rises with speed and slip", () => {
  const mod = loadThermal();
  const t = thermal();
  for (let i = 0; i < 600; i++) {
    mod.updateTires(t, 1 / 60, 40, 0.5);
  }
  assert.ok(t.tires.temperature > t.tires.ambient);
});

test("thermal: updateAll advances all systems", () => {
  const mod = loadThermal();
  const t = thermal();
  for (let i = 0; i < 300; i++) {
    mod.updateAll(t, 1 / 60, { rpm: 4000, torque: 250, running: true, brakeForce: 500, speed: 30, slip: 0.2 });
  }
  assert.ok(t.engine.temperature > t.engine.ambient);
  assert.ok(t.brakes.temperature > t.brakes.ambient);
  assert.ok(t.tires.temperature > t.tires.ambient);
});

test("thermal: temperatures stay bounded under extreme load", () => {
  const mod = loadThermal();
  const t = thermal();
  for (let i = 0; i < 5000; i++) {
    mod.updateAll(t, 1 / 60, { rpm: 8000, torque: 500, running: true, brakeForce: 2000, speed: 100, slip: 1.0 });
    assert.ok(mod.isBounded(t), "bounded under extreme load");
  }
});

test("thermal: overheating detection works", () => {
  const mod = loadThermal();
  const t = thermal();
  // Pristine: nothing overheating.
  const cool = mod.isOverheating(t);
  assert.strictEqual(cool.engine, false);
  assert.strictEqual(cool.brakes, false);
  // Induce overheating.
  t.engine.temperature = 150;
  t.brakes.temperature = 900;
  t.tires.temperature = 200;
  const hot = mod.isOverheating(t);
  assert.strictEqual(hot.engine, true);
  assert.strictEqual(hot.brakes, true);
  assert.strictEqual(hot.tires, true);
});

test("thermal: cooling multiplier grows with speed", () => {
  const mod = loadThermal();
  assert.strictEqual(mod.coolingMultiplier(0), 1);
  assert.ok(mod.coolingMultiplier(50) > 1);
  // Capped at 3x.
  assert.ok(mod.coolingMultiplier(1000) <= 3.0);
});

test("thermal: custom parameters are honored", () => {
  const mod = loadThermal();
  const t = thermal({
    engine: { ambient: 0, heatCapacity: 100, coolantFlow: 0.1, idleHeat: 10, loadHeatFactor: 0 },
  });
  // With tiny heat capacity and strong cooling, temperature stays near ambient.
  for (let i = 0; i < 600; i++) mod.updateEngine(t, 1 / 60, 4000, 250, true);
  assert.ok(t.engine.temperature < 20, "strong cooling keeps temperature low: " + t.engine.temperature);
});

test("thermal: no NaN under long runs", () => {
  const mod = loadThermal();
  const t = thermal();
  for (let i = 0; i < 10000; i++) {
    const speed = i % 2 === 0 ? 0 : 60;
    mod.updateAll(t, 1 / 60, { rpm: 3000, torque: 200, running: true, brakeForce: speed ? 600 : 0, speed, slip: 0.1 });
  }
  assert.ok(Number.isFinite(t.engine.temperature));
  assert.ok(Number.isFinite(t.brakes.temperature));
  assert.ok(Number.isFinite(t.tires.temperature));
});
