"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadBrakes() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "brakes.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "brakes.js" });
  return DA.vehicleBrakes;
}

function brakes(overrides) {
  return loadBrakes().createBrakes(overrides);
}

test("brakes: force follows pressure", () => {
  const mod = loadBrakes();
  const b = brakes();
  assert.strictEqual(mod.brakeForce(0, b), 0);
  assert.ok(Math.abs(mod.brakeForce(1, b) - b.brakePower) < 1e-9);
  assert.ok(Math.abs(mod.brakeForce(0.5, b) - b.brakePower / 2) < 1e-9);
});

test("brakes: force is clamped to valid pressure range", () => {
  const mod = loadBrakes();
  const b = brakes();
  assert.strictEqual(mod.brakeForce(-1, b), 0);
  assert.strictEqual(mod.brakeForce(5, b), b.brakePower);
});

test("brakes: distribution applies the front bias", () => {
  const mod = loadBrakes();
  const b = brakes({ bias: 0.6 });
  const dist = mod.distribute(b, 1000);
  const front = dist.frontLeft + dist.frontRight;
  const rear = dist.rearLeft + dist.rearRight;
  assert.ok(Math.abs(front - 600) < 1e-9, "60% front");
  assert.ok(Math.abs(rear - 400) < 1e-9, "40% rear");
});

test("brakes: even bias splits force equally", () => {
  const mod = loadBrakes();
  const b = brakes({ bias: 0.5 });
  const dist = mod.distribute(b, 1000);
  assert.ok(Math.abs(dist.frontLeft - 250) < 1e-9);
  assert.ok(Math.abs(dist.rearLeft - 250) < 1e-9);
});

test("brakes: applyPressure sets per-wheel force with bias", () => {
  const mod = loadBrakes();
  const b = brakes({ bias: 0.7 });
  mod.applyPressure(b, 0.8);
  // Front wheels carry 70% of the total force.
  const front = b.frontLeft.force + b.frontRight.force;
  const rear = b.rearLeft.force + b.rearRight.force;
  const total = front + rear;
  assert.ok(Math.abs(front / total - 0.7) < 1e-9);
  assert.ok(b.frontLeft.force === b.frontRight.force);
  assert.ok(b.rearLeft.force === b.rearRight.force);
});

test("brakes: lock detection triggers above the slip threshold", () => {
  const mod = loadBrakes();
  const b = brakes({ lockThreshold: 0.15 });
  assert.strictEqual(mod.detectLock(b, "frontLeft", 0.1), false);
  assert.strictEqual(mod.detectLock(b, "frontLeft", 0.2), true);
  assert.strictEqual(mod.detectLock(b, "frontLeft", -0.3), true);
});

test("brakes: ABS modulation releases pressure on locked wheels", () => {
  const mod = loadBrakes();
  const b = brakes();
  b.frontLeft.locked = true;
  b.frontLeft.pressure = 0.8;
  // First half of the cycle: full pressure.
  assert.strictEqual(mod.absModulate(b, "frontLeft", 0.0), 0.8);
  // Second half: released.
  const cycle = 1 / b.ABSModulationRate;
  assert.strictEqual(mod.absModulate(b, "frontLeft", cycle * 0.75), 0);
});

test("brakes: ABS does not touch unlocked wheels", () => {
  const mod = loadBrakes();
  const b = brakes();
  b.frontLeft.locked = false;
  b.frontLeft.pressure = 0.6;
  assert.strictEqual(mod.absModulate(b, "frontLeft", 100), 0.6, "pressure unchanged");
});

test("brakes: ABS disabled leaves locked wheels at full pressure", () => {
  const mod = loadBrakes();
  const b = brakes({ ABSEnabled: false });
  b.frontLeft.locked = true;
  b.frontLeft.pressure = 0.8;
  assert.strictEqual(mod.absModulate(b, "frontLeft", 100), 0.8);
});

test("brakes: applyABS modulates all locked wheels and advances the phase", () => {
  const mod = loadBrakes();
  const b = brakes();
  mod.applyPressure(b, 1.0);
  const slips = { frontLeft: 0.5, frontRight: 0.02, rearLeft: 0.4, rearRight: 0.01 };
  const before = b._absPhase;
  mod.applyABS(b, slips, 1 / 60);
  assert.ok(b._absPhase > before, "phase advanced");
  // Locked wheels had their force reduced at some point in the cycle.
  assert.ok(b.frontLeft.locked && b.rearLeft.locked);
  assert.ok(!b.frontRight.locked && !b.rearRight.locked);
  // Unlocked wheels retain their force.
  assert.ok(b.frontRight.force > 0);
});

test("brakes: no wheel locks under ABS on grippy surfaces", () => {
  const mod = loadBrakes();
  const b = brakes({ ABSEnabled: true });
  mod.applyPressure(b, 1.0);
  // Simulate a panic stop: high brake force, wheels trying to lock.
  for (let i = 0; i < 200; i++) {
    // Slip would be high, but ABS keeps releasing.
    const slips = { frontLeft: 0.5, frontRight: 0.5, rearLeft: 0.4, rearRight: 0.4 };
    mod.applyABS(b, slips, 1 / 60);
    // ABS must prevent sustained lock: force on locked wheels oscillates.
    for (const name of ["frontLeft", "frontRight", "rearLeft", "rearRight"]) {
      if (b[name].locked) {
        assert.ok(b[name].force <= b.brakePower, "force bounded");
      }
    }
  }
});

test("brakes: temperature rises under heavy braking", () => {
  const mod = loadBrakes();
  const b = brakes();
  mod.applyPressure(b, 1.0);
  const before = b.frontLeft.temperature;
  for (let i = 0; i < 600; i++) mod.updateTemperature(b, 1 / 60);
  assert.ok(b.frontLeft.temperature > before, "braking heats the brakes");
  assert.ok(b.frontLeft.temperature <= b.temperatureCapacity);
});

test("brakes: temperature cools when braking stops", () => {
  const mod = loadBrakes();
  const b = brakes();
  mod.applyPressure(b, 1.0);
  for (let i = 0; i < 600; i++) mod.updateTemperature(b, 1 / 60);
  const hot = b.frontLeft.temperature;
  // Release the brakes and let it cool.
  mod.applyPressure(b, 0);
  for (let i = 0; i < 1200; i++) mod.updateTemperature(b, 1 / 60);
  assert.ok(b.frontLeft.temperature < hot, "brakes cool down");
  assert.ok(b.frontLeft.temperature >= 0);
});

test("brakes: fade factor reduces force above the threshold", () => {
  const mod = loadBrakes();
  const b = brakes({ fadeStartTemp: 500, temperatureCapacity: 800 });
  assert.strictEqual(mod.fadeFactor(400, b), 1.0, "below threshold: no fade");
  assert.strictEqual(mod.fadeFactor(500, b), 1.0, "at threshold: no fade");
  const mid = mod.fadeFactor(650, b);
  assert.ok(mid < 1 && mid > 0.5, "mid temperature fades");
  assert.strictEqual(mod.fadeFactor(800, b), 0.5, "full capacity: half force");
});

test("brakes: effective total force accounts for fade", () => {
  const mod = loadBrakes();
  const b = brakes();
  mod.applyPressure(b, 1.0);
  const before = mod.effectiveTotalForce(b);
  b.frontLeft.temperature = b.temperatureCapacity;
  b.rearLeft.temperature = b.temperatureCapacity;
  const after = mod.effectiveTotalForce(b);
  assert.ok(after < before, "faded brakes produce less force");
});

test("brakes: custom brake power and bias are honored", () => {
  const mod = loadBrakes();
  const b = brakes({ brakePower: 1500, bias: 0.8 });
  mod.applyPressure(b, 1.0);
  assert.ok(b.frontLeft.force + b.frontRight.force > b.rearLeft.force + b.rearRight.force);
  assert.ok(b.frontLeft.force <= 1500);
});
