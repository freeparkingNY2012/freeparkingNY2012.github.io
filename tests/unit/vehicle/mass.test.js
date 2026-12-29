"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadMass() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "mass.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "mass.js" });
  return DA.vehicleMass;
}

function model(overrides) {
  const mod = loadMass();
  return mod.createMassModel(Object.assign({ mass: 1500, wheelbase: 2.7, height: 1.4 }, overrides));
}

test("mass: axle loads sum to total weight", () => {
  const mod = loadMass();
  const m = model();
  const loads = mod.axleLoads(m);
  assert.ok(Math.abs(loads.front + loads.rear - loads.total) < 1e-9);
  assert.ok(Math.abs(loads.total - 1500 * 9.81) < 1e-6);
});

test("mass: front-heavy CoG puts more load on the front axle", () => {
  const mod = loadMass();
  const front = model({ cogLongitudinal: 0.7 });
  const rear = model({ cogLongitudinal: 0.2 });
  assert.ok(mod.axleLoads(front).front > mod.axleLoads(rear).front);
  assert.ok(mod.axleLoads(front).rear < mod.axleLoads(rear).rear);
});

test("mass: evenly placed CoG splits load equally", () => {
  const mod = loadMass();
  const m = model({ cogLongitudinal: 0.5 });
  const loads = mod.axleLoads(m);
  assert.ok(Math.abs(loads.front - loads.rear) < 1e-9);
});

test("mass: load transfer shifts weight under acceleration", () => {
  const mod = loadMass();
  const m = model();
  const accel = mod.loadTransfer(m, 3.0);
  assert.ok(accel.front < 0, "accelerating unloads the front axle");
  assert.ok(accel.rear > 0, "accelerating loads the rear axle");
  assert.ok(Math.abs(accel.front + accel.rear) < 1e-9, "transfer is equal and opposite");
});

test("mass: braking shifts weight to the front", () => {
  const mod = loadMass();
  const m = model();
  const brake = mod.loadTransfer(m, -4.0);
  assert.ok(brake.front > 0, "braking loads the front axle");
  assert.ok(brake.rear < 0, "braking unloads the rear axle");
});

test("mass: dynamic loads are physically consistent", () => {
  const mod = loadMass();
  const m = model();
  const accel = 2.5;
  const dynamic = mod.dynamicAxleLoads(m, accel);
  const staticLoads = mod.axleLoads(m);
  assert.ok(dynamic.front < staticLoads.front);
  assert.ok(dynamic.rear > staticLoads.rear);
  // Total weight is preserved.
  assert.ok(Math.abs(dynamic.front + dynamic.rear - staticLoads.total) < 1e-9);
  // No negative loads under normal acceleration.
  assert.ok(dynamic.front > 0 && dynamic.rear > 0);
});

test("mass: no negative or NaN loads across a range of accelerations", () => {
  const mod = loadMass();
  const m = model();
  for (let a = -8; a <= 8.001; a += 0.5) {
    const loads = mod.dynamicAxleLoads(m, a);
    assert.ok(Number.isFinite(loads.front), "front load finite at " + a);
    assert.ok(Number.isFinite(loads.rear), "rear load finite at " + a);
  }
});

test("mass: weight distribution percentages are normalized", () => {
  const mod = loadMass();
  const wd = mod.weightDistribution(model());
  assert.ok(Math.abs(wd.front + wd.rear - 1) < 1e-9);
  assert.ok(wd.front > 0 && wd.rear > 0);
});

test("mass: tire loads split axle loads across four tires", () => {
  const mod = loadMass();
  const tires = mod.tireLoads(model(), 0);
  const loads = mod.axleLoads(model());
  assert.ok(Math.abs(tires.frontLeft * 2 - loads.front) < 1e-9);
  assert.ok(Math.abs(tires.rearLeft * 2 - loads.rear) < 1e-9);
  assert.strictEqual(tires.frontLeft, tires.frontRight);
  assert.strictEqual(tires.rearLeft, tires.rearRight);
});

test("mass: validation accepts a good model and rejects bad ones", () => {
  const mod = loadMass();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(mod.validateModel(model()))), []);
  assert.ok(mod.validateModel(model({ mass: -1 })).length > 0);
  assert.ok(mod.validateModel(model({ cogLongitudinal: -0.5 })).length > 0);
  assert.ok(mod.validateModel(model({ cogLongitudinal: 99 })).length > 0);
});

test("mass: defaults produce a sane baseline model", () => {
  const mod = loadMass();
  const m = mod.createMassModel({});
  assert.strictEqual(m.mass, 1500);
  assert.strictEqual(m.wheelbase, 2.7);
  assert.ok(m.cog.height > 0);
  assert.ok(m.cog.longitudinal > 0 && m.cog.longitudinal < m.wheelbase);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(mod.validateModel(m))), []);
});
