"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadSteering() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "steering.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "steering.js" });
  return DA.vehicleSteering;
}

function steer() {
  return loadSteering().createSteering();
}

test("steering: wheel angle respects lock limits", () => {
  const mod = loadSteering();
  const s = steer();
  // Full lock input saturates at the max angle.
  const full = mod.wheelAngleFromInput(1, s);
  assert.ok(Math.abs(full - s.maxSteerAngle) < 1e-9);
  const fullLeft = mod.wheelAngleFromInput(-1, s);
  assert.ok(Math.abs(fullLeft + s.maxSteerAngle) < 1e-9);
});

test("steering: input beyond ±1 still clamps to lock", () => {
  const mod = loadSteering();
  const s = steer();
  assert.ok(Math.abs(mod.wheelAngleFromInput(5, s) - s.maxSteerAngle) < 1e-9);
  assert.ok(Math.abs(mod.wheelAngleFromInput(-9, s) + s.maxSteerAngle) < 1e-9);
});

test("steering: clampAngle limits any angle", () => {
  const mod = loadSteering();
  assert.strictEqual(mod.clampAngle(1.0, 0.6), 0.6);
  assert.strictEqual(mod.clampAngle(-1.0, 0.6), -0.6);
  assert.strictEqual(mod.clampAngle(0.3, 0.6), 0.3);
});

test("steering: wheel angle scales linearly with input", () => {
  const mod = loadSteering();
  const s = steer();
  const half = mod.wheelAngleFromInput(0.5, s);
  const full = mod.wheelAngleFromInput(1, s);
  assert.ok(Math.abs(half - full / 2) < 1e-9);
});

test("steering: self-aligning torque returns the wheel to center", () => {
  const mod = loadSteering();
  const s = steer();
  // Apply full lock, then release the input.
  for (let i = 0; i < 100; i++) mod.update(s, 1, 1 / 120);
  assert.ok(Math.abs(s.wheelAngle - s.maxSteerAngle) < 1e-9, "wheel at lock");
  // Release: the wheel must return to straight.
  for (let i = 0; i < 300; i++) mod.update(s, 0, 1 / 120);
  assert.ok(Math.abs(s.wheelAngle) < 0.01, "wheel returns to center: " + s.wheelAngle);
});

test("steering: self-aligning torque is strongest at lock and zero at center", () => {
  const mod = loadSteering();
  const s = steer();
  const atCenter = mod.selfAlignTorque(0, s);
  const atLock = mod.selfAlignTorque(s.maxSteerAngle, s);
  assert.ok(atCenter === 0, "zero torque at center");
  assert.ok(atLock < 0, "torque opposes the steer angle");
  assert.ok(Math.abs(atLock) > 0);
});

test("steering: response to a step input is stable and bounded", () => {
  const mod = loadSteering();
  const s = steer();
  for (let i = 0; i < 200; i++) {
    mod.update(s, 0.3, 1 / 120);
    assert.ok(Math.abs(s.wheelAngle) <= s.maxSteerAngle + 1e-9, "bounded within lock");
    assert.ok(Number.isFinite(s.wheelAngle));
  }
});

test("steering: no jitter at lock", () => {
  const mod = loadSteering();
  const s = steer();
  // Hold full lock for many steps; the angle must stay pinned.
  for (let i = 0; i < 100; i++) mod.update(s, 1, 1 / 120);
  const afterLock = s.wheelAngle;
  for (let i = 0; i < 100; i++) mod.update(s, 1, 1 / 120);
  assert.ok(Math.abs(s.wheelAngle - afterLock) < 1e-9, "no drift at lock");
});

test("steering: Ackermann inner wheel turns tighter than outer", () => {
  const mod = loadSteering();
  // Turning left at a finite radius.
  const ack = mod.ackermann(2.7, 1.6, 10);
  assert.ok(Math.abs(ack.inner) > Math.abs(ack.outer), "inner wheel tighter");
  assert.ok(ack.inner > 0 && ack.outer > 0);
  // Turning right mirrors the signs.
  const right = mod.ackermann(2.7, 1.6, -10);
  assert.ok(Math.abs(right.inner) > Math.abs(right.outer));
  assert.ok(right.inner < 0 && right.outer < 0);
});

test("steering: Ackermann is zero at infinite radius (straight)", () => {
  const mod = loadSteering();
  const ack = mod.ackermann(2.7, 1.6, 1e12);
  assert.ok(Math.abs(ack.inner) < 1e-6 && Math.abs(ack.outer) < 1e-6);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(mod.ackermann(2.7, 1.6, 0))), JSON.parse(JSON.stringify({ inner: 0, outer: 0 })));
});

test("steering: per-wheel angles follow Ackermann geometry", () => {
  const mod = loadSteering();
  const s = steer();
  // Steer right: right wheel (inner) turns more.
  mod.update(s, 1, 1 / 120);
  for (let i = 0; i < 100; i++) mod.update(s, 1, 1 / 120);
  const wheels = mod.wheelAngles(s, 2.7, 1.6);
  assert.ok(Math.abs(wheels.right) > Math.abs(wheels.left), "inner wheel tighter");
  assert.ok(wheels.right > 0 && wheels.left > 0);
});

test("steering: straight steering produces zero wheel angles", () => {
  const mod = loadSteering();
  const s = steer();
  const wheels = mod.wheelAngles(s, 2.7, 1.6);
  assert.strictEqual(wheels.left, 0);
  assert.strictEqual(wheels.right, 0);
});

test("steering: custom lock limits are honored", () => {
  const mod = loadSteering();
  const s = mod.createSteering({ maxSteerAngle: 1.0 });
  assert.ok(Math.abs(mod.wheelAngleFromInput(1, s) - 1.0) < 1e-9);
  // Update must respect the custom lock.
  mod.update(s, 1, 1 / 120);
  for (let i = 0; i < 100; i++) mod.update(s, 1, 1 / 120);
  assert.ok(Math.abs(s.wheelAngle - 1.0) < 1e-9);
});
