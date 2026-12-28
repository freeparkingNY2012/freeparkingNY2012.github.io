"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadVehicleState() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "state.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "state.js" });
  return DA.vehicleState;
}

test("vehicle state: defaults are complete and valid", () => {
  const mod = loadVehicleState();
  const params = mod.createParams();
  const errors = mod.validateParams(params);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(errors)), []);
  assert.ok(params.mass > 0);
  assert.ok(params.gearRatios.length >= 4);
});

test("vehicle state: state initializes from parameters", () => {
  const mod = loadVehicleState();
  const params = mod.createParams({ mass: 1200 });
  const state = mod.createState(params);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(state.position)), [0, 0, 0]);
  assert.strictEqual(state.speed, 0);
  assert.strictEqual(state.gear, 1);
  assert.strictEqual(state.throttle, 0);
  assert.strictEqual(state.fuel, 100);
  assert.strictEqual(state.alive, true);
  assert.strictEqual(state.wheelAngle, 0);
});

test("vehicle state: parameter validation rejects invalid masses", () => {
  const mod = loadVehicleState();
  assert.throws(() => mod.createParams({ mass: -500 }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ mass: 1e9 }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ mass: NaN }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ mass: "heavy" }), /Invalid vehicle parameters/);
});

test("vehicle state: parameter validation rejects invalid dimensions", () => {
  const mod = loadVehicleState();
  assert.throws(() => mod.createParams({ length: 0 }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ width: -1 }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ wheelbase: 0 }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ tireRadius: 0 }), /Invalid vehicle parameters/);
});

test("vehicle state: parameter validation rejects invalid powertrain", () => {
  const mod = loadVehicleState();
  assert.throws(() => mod.createParams({ enginePower: 0 }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ engineTorque: -10 }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ gearRatios: [] }), /Invalid vehicle parameters/);
  assert.throws(() => mod.createParams({ gearRatios: [3, -1, 2] }), /Invalid vehicle parameters/);
});

test("vehicle state: validation reports all problems", () => {
  const mod = loadVehicleState();
  const errors = mod.validateParams({ mass: -1, length: -2, gearRatios: [] });
  assert.ok(errors.length >= 3, "each invalid field reported: " + errors.length);
});

test("vehicle state: overrides merge over defaults", () => {
  const mod = loadVehicleState();
  const params = mod.createParams({ mass: 1800, enginePower: 250 });
  assert.strictEqual(params.mass, 1800);
  assert.strictEqual(params.enginePower, 250);
  // Untouched defaults remain.
  assert.strictEqual(params.width, mod.DEFAULTS.width);
  assert.strictEqual(params.gearRatios.length, mod.DEFAULTS.gearRatios.length);
});

test("vehicle state: telemetry records and caps samples", () => {
  const mod = loadVehicleState();
  const tele = new mod.Telemetry(3);
  tele.record({ t: 0, speed: 10 });
  tele.record({ t: 1, speed: 20 });
  tele.record({ t: 2, speed: 30 });
  tele.record({ t: 3, speed: 40 });
  assert.strictEqual(tele.size(), 3);
  const samples = tele.samples();
  assert.strictEqual(samples[0].t, 1, "oldest sample dropped");
  assert.strictEqual(samples[2].speed, 40);
});

test("vehicle state: telemetry samples are copied", () => {
  const mod = loadVehicleState();
  const tele = new mod.Telemetry();
  const original = { t: 0, speed: 10 };
  tele.record(original);
  original.speed = 999;
  const latest = tele.latest();
  assert.strictEqual(latest.speed, 10, "recorded sample must be immutable");
});

test("vehicle state: sampleOf captures simulation values", () => {
  const mod = loadVehicleState();
  const state = mod.createState();
  state.position = [5, 0, -3];
  state.speed = 22.5;
  state.heading = 0.4;
  state.gear = 3;
  const sample = mod.sampleOf(state, 1.5);
  assert.strictEqual(sample.t, 1.5);
  assert.strictEqual(sample.speed, 22.5);
  assert.strictEqual(sample.gear, 3);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sample.position)), [5, 0, -3]);
});

test("vehicle state: reset returns a fresh state", () => {
  const mod = loadVehicleState();
  const params = mod.createParams();
  const state = mod.createState(params);
  state.position = [99, 99, 99];
  state.speed = 100;
  state.gear = 6;
  mod.reset(state, params);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(state.position)), [0, 0, 0]);
  assert.strictEqual(state.speed, 0);
  assert.strictEqual(state.gear, 1);
});

test("vehicle state: telemetry clear and latest", () => {
  const mod = loadVehicleState();
  const tele = new mod.Telemetry();
  assert.strictEqual(tele.latest(), null);
  tele.record({ t: 0 });
  assert.strictEqual(tele.latest().t, 0);
  tele.clear();
  assert.strictEqual(tele.size(), 0);
  assert.strictEqual(tele.latest(), null);
});
