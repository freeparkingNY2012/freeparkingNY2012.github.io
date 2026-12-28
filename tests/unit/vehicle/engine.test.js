"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadEngine() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "engine.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "engine.js" });
  return DA.vehicleEngine;
}

function engine() {
  return loadEngine().createEngine();
}

test("engine: torque curve interpolates linearly between points", () => {
  const mod = loadEngine();
  const curve = [[0, 100], [1000, 200], [2000, 300]];
  assert.strictEqual(mod.interpolateCurve(curve, 0), 100);
  assert.strictEqual(mod.interpolateCurve(curve, 1000), 200);
  assert.strictEqual(mod.interpolateCurve(curve, 2000), 300);
  // Midpoint interpolation.
  assert.strictEqual(mod.interpolateCurve(curve, 500), 150);
});

test("engine: torque curve clamps outside the range", () => {
  const mod = loadEngine();
  const curve = [[1000, 200], [3000, 300]];
  assert.strictEqual(mod.interpolateCurve(curve, 100), 200);
  assert.strictEqual(mod.interpolateCurve(curve, 5000), 300);
});

test("engine: torque output follows the curve with throttle", () => {
  const mod = loadEngine();
  const e = engine();
  // Full throttle at peak torque RPM: curve value minus friction.
  const peak = mod.torqueAt(e, 5500, 1.0);
  // Partial throttle reduces output proportionally.
  const half = mod.torqueAt(e, 5500, 0.5);
  assert.ok(peak > half, "full throttle must produce more torque");
  assert.ok(peak > 0);
  // Zero throttle: no drive torque.
  assert.strictEqual(mod.torqueAt(e, 5500, 0), 0);
});

test("engine: torque never goes negative", () => {
  const mod = loadEngine();
  const e = engine();
  for (let rpm = e.idleRpm; rpm <= e.redlineRpm; rpm += 100) {
    assert.ok(mod.torqueAt(e, rpm, 0.2) >= 0);
  }
});

test("engine: power is torque times angular velocity", () => {
  const mod = loadEngine();
  const e = engine();
  const rpm = 4000;
  const t = mod.torqueAt(e, rpm, 1.0);
  const p = mod.powerAt(e, rpm, 1.0);
  const omega = (rpm * 2 * Math.PI) / 60;
  assert.ok(Math.abs(p - t * omega) < 1e-6);
  assert.ok(p > 0);
});

test("engine: rev limiter caps RPM", () => {
  const mod = loadEngine();
  const e = engine();
  assert.strictEqual(mod.clampRpm(e, e.redlineRpm + 500), e.redlineRpm);
  assert.strictEqual(mod.clampRpm(e, e.redlineRpm), e.redlineRpm);
  assert.strictEqual(mod.clampRpm(e, e.idleRpm - 100), e.idleRpm);
});

test("engine: rev limiter engages under sustained load", () => {
  const mod = loadEngine();
  const e = engine();
  // Apply full throttle and no load; RPM climbs toward the redline.
  for (let i = 0; i < 2000; i++) {
    mod.step(e, 1.0, 0, 1.2, 1 / 120);
  }
  assert.ok(e.rpm <= e.redlineRpm + 1e-9, "RPM must not exceed redline: " + e.rpm);
  assert.ok(Math.abs(e.rpm - e.redlineRpm) < 50, "RPM settles at the limit: " + e.rpm);
});

test("engine: throttle response is stable and bounded", () => {
  const mod = loadEngine();
  const e = engine();
  for (let i = 0; i < 300; i++) {
    mod.step(e, 0.7, -20, 1.2, 1 / 120);
    assert.ok(e.throttle >= 0 && e.throttle <= 1, "throttle bounded");
    assert.ok(e.throttle <= 0.7 + 1e-9, "throttle never overshoots the target");
    assert.ok(Number.isFinite(e.rpm));
  }
});

test("engine: throttle approaches the target exponentially", () => {
  const mod = loadEngine();
  const e = engine();
  mod.step(e, 1.0, 0, 1.2, 1 / 120);
  const first = e.throttle;
  for (let i = 0; i < 120; i++) mod.step(e, 1.0, 0, 1.2, 1 / 120);
  assert.ok(first < e.throttle, "throttle rises toward the target");
  assert.ok(Math.abs(e.throttle - 1.0) < 0.05, "throttle settles near the target: " + e.throttle);
});

test("engine: engine braking responds to throttle release", () => {
  const mod = loadEngine();
  const e = engine();
  e.throttle = 0;
  const braking = mod.engineBrakingTorque(e, 4000);
  assert.ok(braking < 0, "engine braking opposes motion");
  assert.ok(Math.abs(braking) > 0);
  // On throttle, no engine braking.
  e.throttle = 1.0;
  assert.strictEqual(mod.engineBrakingTorque(e, 4000), 0);
});

test("engine: engine braking decelerates RPM", () => {
  const mod = loadEngine();
  const e = engine();
  e.throttle = 0;
  e.rpm = 5000;
  const before = e.rpm;
  for (let i = 0; i < 120; i++) {
    const brake = mod.engineBrakingTorque(e, e.rpm);
    mod.step(e, 0, brake, 1.2, 1 / 120);
  }
  assert.ok(e.rpm < before, "RPM falls under engine braking");
});

test("engine: power curve is monotonic below peak then falls", () => {
  const mod = loadEngine();
  const e = engine();
  const curve = mod.powerCurve(e, 20);
  // Find the peak.
  let peakIdx = 0;
  for (let i = 0; i < curve.length; i++) {
    if (curve[i][1] > curve[peakIdx][1]) peakIdx = i;
  }
  // Before the peak, power increases.
  for (let i = 1; i <= peakIdx; i++) {
    assert.ok(curve[i][1] >= curve[i - 1][1] - 1e-9, "power rises before peak");
  }
  // After the peak, power falls.
  for (let i = peakIdx + 1; i < curve.length; i++) {
    assert.ok(curve[i][1] <= curve[i - 1][1] + 1e-9, "power falls after peak");
  }
});

test("engine: custom torque curves are honored", () => {
  const mod = loadEngine();
  const e = mod.createEngine({
    torqueCurve: [[0, 100], [5000, 500]],
    redlineRpm: 6000,
  });
  assert.ok(mod.torqueAt(e, 5000, 1.0) > mod.torqueAt(e, 1000, 1.0));
  assert.strictEqual(e.redlineRpm, 6000);
});

test("engine: no NaN under long runs", () => {
  const mod = loadEngine();
  const e = engine();
  for (let i = 0; i < 5000; i++) {
    const target = i % 200 < 100 ? 1.0 : 0.0;
    const load = i % 200 < 100 ? -10 : 30;
    mod.step(e, target, load, 1.2, 1 / 120);
  }
  assert.ok(Number.isFinite(e.rpm));
  assert.ok(Number.isFinite(e.throttle));
});
