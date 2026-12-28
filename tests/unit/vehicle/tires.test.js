"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadTires() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "tires.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "tires.js" });
  return DA.vehicleTires;
}

test("tires: slip ratio is zero for free rolling", () => {
  const mod = loadTires();
  assert.strictEqual(mod.slipRatio(10, 10), 0);
  // Slower wheel than the vehicle: positive slip (braking regime).
  assert.ok(mod.slipRatio(8, 10) > 0);
  // Faster wheel than the vehicle: negative slip (over-spin).
  assert.ok(mod.slipRatio(12, 10) < 0);
});

test("tires: locked wheel gives slip ratio of one", () => {
  const mod = loadTires();
  assert.strictEqual(mod.slipRatio(0, 10), 1);
  // Stopped vehicle: no division by zero.
  assert.strictEqual(mod.slipRatio(0, 0), 0);
});

test("tires: slip ratio is symmetric around the speed", () => {
  const mod = loadTires();
  assert.ok(Math.abs(Math.abs(mod.slipRatio(12, 10)) - Math.abs(mod.slipRatio(8, 10))) < 1e-9);
});

test("tires: slip angle is the difference between heading and velocity", () => {
  const mod = loadTires();
  assert.strictEqual(mod.slipAngle(0.5, 0.2), 0.3);
  assert.strictEqual(mod.slipAngle(0, 0.3), -0.3);
  assert.strictEqual(mod.slipAngle(0.3, 0.3), 0);
});

test("tires: grip curve peaks at the critical slip angle", () => {
  const mod = loadTires();
  const peak = mod.gripCurve(0.15);
  const low = mod.gripCurve(0.05);
  const high = mod.gripCurve(0.3);
  assert.ok(low < peak, "below the peak");
  assert.ok(high < peak, "above the peak falls off");
  assert.ok(Math.abs(peak - 1.0) < 1e-9, "peak equals peakGrip");
});

test("tires: grip curve is zero at zero slip", () => {
  const mod = loadTires();
  assert.strictEqual(mod.gripCurve(0), 0);
});

test("tires: grip curve is symmetric in slip sign", () => {
  const mod = loadTires();
  assert.ok(Math.abs(mod.gripCurve(0.2) - mod.gripCurve(-0.2)) < 1e-9);
});

test("tires: load sensitivity reduces peak grip with load", () => {
  const mod = loadTires();
  const ref = 4000; // N per tire reference load
  const light = mod.loadSensitivityGrip(3000, ref);
  const heavy = mod.loadSensitivityGrip(6000, ref);
  assert.ok(light > heavy, "heavier load must reduce grip");
  assert.ok(Math.abs(light - 1.0) < 1e-9, "at reference load grip is unchanged");
});

test("tires: longitudinal force saturates at grip", () => {
  const mod = loadTires();
  const ref = 4000;
  const small = mod.longitudinalForce(0.1, ref, ref);
  const locked = mod.longitudinalForce(1.0, ref, ref);
  assert.ok(small < locked);
  // Locked-wheel force is bounded by mu * grip.
  assert.ok(Math.abs(locked - 1.0) < 1e-9);
  assert.ok(Math.abs(mod.longitudinalForce(-1.0, ref, ref) + 1.0) < 1e-9, "braking is negative");
});

test("tires: lateral force follows the grip curve", () => {
  const mod = loadTires();
  const ref = 4000;
  const small = mod.lateralForce(0.05, ref, ref);
  const peak = mod.lateralForce(0.15, ref, ref);
  assert.ok(small < peak);
  // Beyond the peak, lateral force falls off.
  const beyond = mod.lateralForce(0.4, ref, ref);
  assert.ok(beyond < peak);
});

test("tires: combined slip respects the friction circle", () => {
  const mod = loadTires();
  const ref = 4000;
  // Full throttle plus full cornering exceeds the circle: must be scaled.
  const combo = mod.combinedSlip(1.0, 0.15, ref, ref);
  assert.strictEqual(combo.scaled, true);
  const magnitude = Math.hypot(combo.longitudinal, combo.lateral);
  assert.ok(magnitude <= 1.0 + 1e-9, "combined force within the circle");
});

test("tires: combined slip passes through when within the circle", () => {
  const mod = loadTires();
  const ref = 4000;
  const small = mod.combinedSlip(0.2, 0.05, ref, ref);
  assert.strictEqual(small.scaled, false);
  assert.ok(small.longitudinal > 0 && small.lateral > 0);
});

test("tires: combined slip is monotonic in longitudinal slip", () => {
  const mod = loadTires();
  const ref = 4000;
  const a = mod.combinedSlip(0.5, 0.1, ref, ref).longitudinal;
  const b = mod.combinedSlip(0.9, 0.1, ref, ref).longitudinal;
  assert.ok(b >= a, "more slip ratio -> at least as much force");
});

test("tires: normalizeSlipRatio clamps extreme inputs", () => {
  const mod = loadTires();
  assert.strictEqual(mod.normalizeSlipRatio(5), 1);
  assert.strictEqual(mod.normalizeSlipRatio(-5), -1);
  assert.strictEqual(mod.normalizeSlipRatio(0.3), 0.3);
});

test("tires: parameters customize the model", () => {
  const mod = loadTires();
  const wet = { friction: 0.6, peakGrip: 0.6 };
  const dry = mod.gripCurve(0.15, { peakGrip: 1.0 });
  const wetGrip = mod.gripCurve(0.15, wet);
  assert.ok(wetGrip < dry, "wet tires have less grip");
});
