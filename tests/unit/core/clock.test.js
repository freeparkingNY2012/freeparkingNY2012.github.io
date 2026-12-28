"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadClock() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "core", "clock.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "clock.js" });
  return DA.clock.FixedClock;
}

test("clock: steps occur at the fixed rate regardless of frame rate", () => {
  const FixedClock = loadClock();
  const clock = new FixedClock(1 / 60);
  // Three frames of differing duration should produce exactly 3 steps total.
  const steps = clock.advance(1 / 60) + clock.advance(1 / 30) + clock.advance(1 / 120);
  assert.strictEqual(steps, 3);
  assert.ok(clock.elapsedMs > 0);
});

test("clock: step count is deterministic for a given elapsed time", () => {
  const FixedClock = loadClock();
  const a = new FixedClock(1 / 60);
  const b = new FixedClock(1 / 60);
  let totalA = 0, totalB = 0;
  for (let i = 0; i < 60; i++) {
    totalA += a.advance(1 / 60);
    totalB += b.advance(1 / 60);
  }
  assert.strictEqual(totalA, totalB);
  assert.strictEqual(totalA, 60);
});

test("clock: pathological frame gaps are clamped", () => {
  const FixedClock = loadClock();
  const clock = new FixedClock(1 / 60, 8);
  // A 10-second frame must not produce 600 steps.
  const steps = clock.advance(10);
  assert.ok(steps <= 8, "steps must be clamped to maxStepsPerFrame");
});

test("clock: accumulator drops excess to stay resynced", () => {
  const FixedClock = loadClock();
  const clock = new FixedClock(1 / 60, 2);
  clock.advance(10);
  assert.strictEqual(clock.accumulator, 0);
});

test("clock: zero or negative step is rejected", () => {
  const FixedClock = loadClock();
  assert.throws(() => new FixedClock(0), /must be positive/);
});
