"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadCockpit() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "cockpit.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "cockpit.js" });
  return DA.renderCockpit;
}

test("cockpit: gauge set covers speed, rpm, fuel, and gear", () => {
  const mod = loadCockpit();
  const keys = Object.keys(mod.GAUGES);
  assert.deepStrictEqual(keys.sort(), ["fuel", "gear", "rpm", "speed"]);
  for (const k of keys) {
    assert.ok(mod.GAUGES[k].min < mod.GAUGES[k].max);
    assert.ok(mod.GAUGES[k].label.length > 0);
  }
});

test("cockpit: gauge angle maps value to angular range", () => {
  const mod = loadCockpit();
  // Minimum -> lower bound, maximum -> upper bound, midpoint -> middle.
  assert.ok(Math.abs(mod.gaugeAngle("speed", 0) - (-0.9)) < 1e-9);
  assert.ok(Math.abs(mod.gaugeAngle("speed", 220) - 0.9) < 1e-9);
  assert.ok(Math.abs(mod.gaugeAngle("speed", 110) - 0) < 1e-9);
});

test("cockpit: values are clamped to gauge domains", () => {
  const mod = loadCockpit();
  assert.strictEqual(mod.normalizeValue("speed", 300), 220);
  assert.strictEqual(mod.normalizeValue("speed", -10), 0);
  assert.strictEqual(mod.normalizeValue("fuel", 50), 50);
});

test("cockpit: unknown gauge returns zero", () => {
  const mod = loadCockpit();
  assert.strictEqual(mod.gaugeAngle("bogus", 5), 0);
  assert.strictEqual(mod.normalizeValue("bogus", 5), 0);
});

test("cockpit: render state maps simulation values to gauges", () => {
  const mod = loadCockpit();
  const sim = { speedKmh: 120, rpm: 3500, fuel: 72, gear: 4 };
  const state = mod.buildCockpit(sim);
  assert.strictEqual(state.values.speed, 120);
  assert.strictEqual(state.values.rpm, 3500);
  assert.strictEqual(state.values.fuel, 72);
  assert.strictEqual(state.values.gear, 4);

  const speedGauge = state.gauges.find((g) => g.name === "speed");
  assert.strictEqual(speedGauge.value, 120);
  assert.ok(Math.abs(speedGauge.angle - mod.gaugeAngle("speed", 120)) < 1e-9);
});

test("cockpit: gear is clamped to the 0..6 range", () => {
  const mod = loadCockpit();
  assert.strictEqual(mod.buildCockpit({ gear: 99 }).values.gear, 6);
  assert.strictEqual(mod.buildCockpit({ gear: -3 }).values.gear, 0);
  assert.strictEqual(mod.buildCockpit({}).values.gear, 0);
});

test("cockpit: panel geometry is well-formed", () => {
  const mod = loadCockpit();
  const state = mod.buildCockpit({ speedKmh: 50 });
  assert.ok(state.panel.width > 0 && state.panel.height > 0 && state.panel.depth > 0);
  assert.strictEqual(state.panel.position.length, 3);
  // Dashboard sits in front of the driver (positive x in body-local).
  assert.ok(state.panel.position[0] > 0);
});

test("cockpit: build is deterministic", () => {
  const mod = loadCockpit();
  const sim = { speedKmh: 65, rpm: 2800, fuel: 40, gear: 3 };
  const a = mod.buildCockpit(sim);
  const b = mod.buildCockpit(sim);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
});
