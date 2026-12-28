"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadDrivetrain() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "drivetrain.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "drivetrain.js" });
  return DA.vehicleDrivetrain;
}

function drivetrain(overrides) {
  return loadDrivetrain().createDrivetrain(overrides);
}

test("drivetrain: total ratio is gear ratio times final drive", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ gearRatios: [3.5, 2.0, 1.0], finalDrive: 3.5 });
  assert.ok(Math.abs(mod.totalRatio(dt, 1) - 12.25) < 1e-9);
  assert.ok(Math.abs(mod.totalRatio(dt, 3) - 3.5) < 1e-9);
  // Uses current gear when not specified.
  dt.gear = 2;
  assert.ok(Math.abs(mod.totalRatio(dt) - 7.0) < 1e-9);
});

test("drivetrain: wheel torque scales with ratio and clutch", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain();
  dt.clutchLock = 1;
  const t1 = mod.wheelTorque(dt, 300, 1);
  dt.gear = 2;
  const t2 = mod.wheelTorque(dt, 300, 2);
  assert.ok(t1 > t2, "lower gear gives more wheel torque");
  // Disengaged clutch: no wheel torque.
  dt.clutchLock = 0;
  assert.strictEqual(mod.wheelTorque(dt, 300, 2), 0);
  // Half clutch: half torque.
  dt.clutchLock = 0.5;
  assert.ok(Math.abs(mod.wheelTorque(dt, 300, 2) - t2 * 0.5 / 1) < 1e-9);
});

test("drivetrain: engine RPM derives from wheel speed", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain();
  const wheelSpeed = 20; // rad/s
  const rpm = mod.engineRpmFromWheel(dt, wheelSpeed, 1);
  const ratio = mod.totalRatio(dt, 1);
  assert.ok(Math.abs(rpm - (wheelSpeed * ratio * 60) / (2 * Math.PI)) < 1e-9);
});

test("drivetrain: manual shift stays within the gear range", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ gearRatios: [3.0, 2.0, 1.0] });
  assert.strictEqual(dt.gear, 1);
  mod.shift(dt, 1);
  assert.strictEqual(dt.gear, 2);
  mod.shift(dt, -1);
  assert.strictEqual(dt.gear, 1);
  // Cannot shift below first gear or above top.
  mod.shift(dt, -1);
  assert.strictEqual(dt.gear, 1);
  mod.shift(dt, 1); mod.shift(dt, 1); mod.shift(dt, 1);
  assert.strictEqual(dt.gear, 3);
  mod.shift(dt, 1);
  assert.strictEqual(dt.gear, 3);
});

test("drivetrain: automatic transmission upshifts at high RPM", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ type: "automatic" });
  for (let i = 0; i < 10; i++) {
    mod.automaticGear(dt, 6000, 1.0);
  }
  assert.strictEqual(dt.gear, dt.gearRatios.length, "reaches top gear at high RPM");
});

test("drivetrain: automatic transmission downshifts at low RPM under load", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ type: "automatic" });
  // Drive to a high gear first.
  for (let i = 0; i < 10; i++) mod.automaticGear(dt, 6000, 1.0);
  // Low RPM with throttle: downshift.
  mod.automaticGear(dt, 3000, 1.0);
  assert.ok(dt.gear < dt.gearRatios.length, "downshifts under load");
});

test("drivetrain: automatic transmission holds gear in the middle band", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ type: "automatic" });
  dt.gear = 3;
  mod.automaticGear(dt, 4500, 0.5);
  assert.strictEqual(dt.gear, 3, "no shift in the middle RPM band");
});

test("drivetrain: sequential shift follows explicit commands", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ type: "sequential" });
  mod.sequentialShift(dt, "up");
  assert.strictEqual(dt.gear, 2);
  mod.sequentialShift(dt, "up");
  assert.strictEqual(dt.gear, 3);
  mod.sequentialShift(dt, "down");
  assert.strictEqual(dt.gear, 2);
  // Unknown command: no change.
  mod.sequentialShift(dt, "sideways");
  assert.strictEqual(dt.gear, 2);
});

test("drivetrain: clutch engagement is stable and bounded", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain();
  for (let i = 0; i < 1200; i++) {
    mod.updateClutch(dt, true, 1 / 120);
    assert.ok(dt.clutchLock >= 0 && dt.clutchLock <= 1);
  }
  assert.ok(Math.abs(dt.clutchLock - 1) < 0.01, "clutch fully engages");
  // Release: disengages.
  for (let i = 0; i < 1200; i++) mod.updateClutch(dt, false, 1 / 120);
  assert.ok(Math.abs(dt.clutchLock) < 0.01, "clutch disengages");
});

test("drivetrain: open differential splits torque evenly at equal speeds", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ diffType: "open" });
  const split = mod.distributeTorque(dt, 1000, 20, 20);
  assert.ok(Math.abs(split.left - 500) < 1e-9);
  assert.ok(Math.abs(split.right - 500) < 1e-9);
});

test("drivetrain: locked differential keeps equal torque at unequal speeds", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ diffType: "locked" });
  const split = mod.distributeTorque(dt, 1000, 30, 10);
  assert.ok(Math.abs(split.left - 500) < 1e-9, "locked diff: equal torque");
  assert.ok(Math.abs(split.right - 500) < 1e-9);
});

test("drivetrain: limited-slip biases torque to the slower wheel", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ diffType: "limited-slip", lsdLock: 0.8 });
  // Right wheel slower: it should receive more torque.
  const split = mod.distributeTorque(dt, 1000, 30, 10);
  assert.ok(split.right > split.left, "slower wheel gets more torque");
  assert.ok(split.left + split.right === 1000);
});

test("drivetrain: open differential favors the faster wheel", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ diffType: "open" });
  // Right wheel slower: open diff sends more torque to the left (faster).
  const split = mod.distributeTorque(dt, 1000, 30, 10);
  assert.ok(split.left > split.right, "open diff favors the faster-spinning wheel");
});

test("drivetrain: brake distribution is even regardless of diff type", () => {
  const mod = loadDrivetrain();
  for (const type of ["open", "locked", "limited-slip"]) {
    const dt = drivetrain({ diffType: type });
    const split = mod.brakeDistribution(dt, 800);
    assert.ok(Math.abs(split.left - 400) < 1e-9);
    assert.ok(Math.abs(split.right - 400) < 1e-9);
  }
});

test("drivetrain: wheel speeds are tracked", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain();
  mod.distributeTorque(dt, 1000, 25, 15);
  assert.strictEqual(dt.leftWheelSpeed, 25);
  assert.strictEqual(dt.rightWheelSpeed, 15);
  assert.ok(Math.abs(dt.wheelSpeed - 20) < 1e-9);
});

test("drivetrain: custom gear sets work", () => {
  const mod = loadDrivetrain();
  const dt = drivetrain({ gearRatios: [4.0, 2.0], finalDrive: 4.0, type: "manual" });
  assert.ok(Math.abs(mod.totalRatio(dt, 1) - 16) < 1e-9);
  assert.ok(Math.abs(mod.totalRatio(dt, 2) - 8) < 1e-9);
});
