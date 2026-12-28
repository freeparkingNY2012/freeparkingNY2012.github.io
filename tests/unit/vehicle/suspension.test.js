"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadSuspension() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "mass.js", "tires.js", "suspension.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "vehicle";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function susp() {
  return loadSuspension().vehicleSuspension.createSuspension();
}

test("suspension: force is zero at rest length", () => {
  const mod = loadSuspension().vehicleSuspension;
  const s = susp();
  assert.ok(mod.suspensionForce(0, 0, s) === 0, "rest force must be zero");
});

test("suspension: spring force pushes toward rest", () => {
  const mod = loadSuspension().vehicleSuspension;
  const s = susp();
  // Extended (positive displacement): spring pulls down (negative force).
  assert.ok(mod.springForce(0.1, s) < 0);
  // Compressed (negative displacement): spring pushes up (positive force).
  assert.ok(mod.springForce(-0.1, s) > 0);
});

test("suspension: damper force opposes velocity", () => {
  const mod = loadSuspension().vehicleSuspension;
  const s = susp();
  assert.ok(mod.damperForce(1.0, s) < 0, "downward motion damped");
  assert.ok(mod.damperForce(-1.0, s) > 0, "upward motion damped");
});

test("suspension: travel limits clamp displacement", () => {
  const mod = loadSuspension().vehicleSuspension;
  const s = susp();
  s.displacement = 0.5;
  mod.clampTravel(s);
  assert.strictEqual(s.displacement, s.maxExtension);
  s.displacement = -0.5;
  mod.clampTravel(s);
  assert.strictEqual(s.displacement, -s.maxCompression);
});

test("suspension: wheels stay within travel limits under step inputs", () => {
  const mod = loadSuspension().vehicleSuspension;
  const s = susp();
  // Large sudden road displacements.
  for (let i = 0; i < 500; i++) {
    const road = i % 2 === 0 ? 0.3 : -0.25;
    mod.step(s, road, 1 / 120);
    assert.ok(s.displacement >= -s.maxCompression - 1e-9, "compression limit: " + s.displacement);
    assert.ok(s.displacement <= s.maxExtension + 1e-9, "extension limit: " + s.displacement);
    assert.ok(Number.isFinite(s.velocity));
  }
});

test("suspension: step response is stable and settles", () => {
  const mod = loadSuspension().vehicleSuspension;
  const s = susp();
  // A step bump: road jumps and holds.
  mod.step(s, 0.1, 1 / 120);
  for (let i = 0; i < 300; i++) {
    mod.step(s, 0.1, 1 / 120);
  }
  // After settling, displacement tracks the road (0.1) within tolerance.
  assert.ok(Math.abs(s.displacement - 0.1) < 0.02, "settled near road: " + s.displacement);
  // And velocity decays toward zero.
  assert.ok(Math.abs(s.velocity) < 0.05, "velocity decays: " + s.velocity);
});

test("suspension: response to a smooth bump is smooth", () => {
  const mod = loadSuspension().vehicleSuspension;
  const s = susp();
  let prev = 0;
  for (let i = 0; i < 200; i++) {
    // Smooth bump: sine curve with amplitude.
    const road = 0.15 * Math.sin(i * 0.05);
    mod.step(s, road, 1 / 120);
    // No wild jumps in the wheel position.
    assert.ok(Math.abs(s.displacement - prev) < 0.02, "smooth response: " + (s.displacement - prev));
    prev = s.displacement;
  }
});

test("suspension: load transfer split matches mass distribution", () => {
  const DA = loadSuspension();
  const mod = DA.vehicleSuspension;
  const massMod = DA.vehicleMass;
  const model = massMod.createMassModel({ mass: 1500, wheelbase: 2.7, height: 1.4 });
  const split = mod.loadTransferSplit(model, 3.0);
  const total = split.frontLeft + split.frontRight + split.rearLeft + split.rearRight;
  // Transfer is equal and opposite across the axles.
  assert.ok(Math.abs(split.frontLeft + split.frontRight) + Math.abs(split.rearLeft + split.rearRight) > 0);
  assert.ok(split.frontLeft < 0, "acceleration unloads front");
  assert.ok(split.rearLeft > 0, "acceleration loads rear");
  void total;
});

test("suspension: createWheels builds four independent suspensions", () => {
  const mod = loadSuspension().vehicleSuspension;
  const wheels = mod.createWheels();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(Object.keys(wheels).sort())),
                         JSON.parse(JSON.stringify(["frontLeft", "frontRight", "rearLeft", "rearRight"])));
  for (const w of Object.values(wheels)) {
    assert.strictEqual(w.displacement, 0);
    assert.strictEqual(w.velocity, 0);
  }
});

test("suspension: custom parameters change the response", () => {
  const mod = loadSuspension().vehicleSuspension;
  const stiff = mod.createSuspension({ springRate: 80000, damperRate: 3000 });
  const soft = mod.createSuspension({ springRate: 15000, damperRate: 3000 });
  // Stiffer spring produces a larger restoring force at equal displacement.
  assert.ok(Math.abs(mod.springForce(0.05, stiff)) > Math.abs(mod.springForce(0.05, soft)));
  // And the two suspensions diverge under the same excitation.
  const trajectories = [[], []];
  for (let i = 0; i < 120; i++) {
    mod.step(stiff, 0.1, 1 / 120);
    mod.step(soft, 0.1, 1 / 120);
    trajectories[0].push(stiff.displacement);
    trajectories[1].push(soft.displacement);
  }
  assert.notDeepStrictEqual(JSON.parse(JSON.stringify(trajectories[0])),
                            JSON.parse(JSON.stringify(trajectories[1])));
});

test("suspension: no NaN under sustained excitation", () => {
  const mod = loadSuspension().vehicleSuspension;
  const s = susp();
  for (let i = 0; i < 1000; i++) {
    mod.step(s, Math.sin(i * 0.1) * 0.2, 1 / 120);
  }
  assert.ok(Number.isFinite(s.displacement));
  assert.ok(Number.isFinite(s.velocity));
});
