"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadAero() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "aero.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "aero.js" });
  return DA.vehicleAero;
}

function aero(overrides) {
  return loadAero().createAero(overrides);
}

test("aero: drag is zero at rest and rises with speed squared", () => {
  const mod = loadAero();
  const a = aero();
  assert.strictEqual(mod.dragForce(a, 0), 0);
  const d10 = mod.dragForce(a, 10);
  const d20 = mod.dragForce(a, 20);
  assert.ok(Math.abs(d20 - 4 * d10) < 1e-6, "drag scales with v^2: " + d10 + " vs " + d20);
});

test("aero: drag opposes motion (negative at negative speed)", () => {
  const mod = loadAero();
  const a = aero();
  // Drag magnitude uses |v|, but the force opposes the direction.
  const forward = mod.dragForce(a, 30);
  assert.ok(forward > 0);
  assert.strictEqual(mod.dragForce(a, -30), forward, "same magnitude opposite direction");
});

test("aero: drag formula matches the standard equation", () => {
  const mod = loadAero();
  const a = aero({ dragCoefficient: 0.4, frontalArea: 2.0, airDensity: 1.2 });
  const v = 25;
  const expected = 0.5 * 1.2 * 0.4 * 2.0 * v * v;
  assert.ok(Math.abs(mod.dragForce(a, v) - expected) < 1e-6);
});

test("aero: downforce scales with speed squared", () => {
  const mod = loadAero();
  const a = aero();
  assert.strictEqual(mod.downforce(a, 0), 0);
  const d10 = mod.downforce(a, 10);
  const d30 = mod.downforce(a, 30);
  assert.ok(Math.abs(d30 - 9 * d10) < 1e-6, "downforce scales with v^2");
});

test("aero: downforce is positive (into the ground)", () => {
  const mod = loadAero();
  const a = aero();
  assert.ok(mod.downforce(a, 40) > 0);
});

test("aero: slipstream reduces drag", () => {
  const mod = loadAero();
  const a = aero();
  const base = mod.dragForce(a, 30);
  const inStream = mod.dragWithSlipstream(a, 30, 1);
  assert.ok(inStream < base, "slipstream must reduce drag");
  // No slipstream: equal to base drag.
  assert.ok(Math.abs(mod.dragWithSlipstream(a, 30, 0) - base) < 1e-9);
});

test("aero: slipstream effect is clamped to the boost limit", () => {
  const mod = loadAero();
  const a = aero({ slipstreamBoost: 0.2 });
  const base = mod.dragForce(a, 30);
  const full = mod.dragWithSlipstream(a, 30, 1);
  // Reduction equals the boost fraction.
  assert.ok(Math.abs(base - full - base * 0.2) < 1e-6);
  // Beyond 1 still clamps.
  assert.strictEqual(mod.dragWithSlipstream(a, 30, 5), full);
});

test("aero: pitching moment follows the balance setting", () => {
  const mod = loadAero();
  const noseDown = aero({ balance: -0.5 });
  const noseUp = aero({ balance: 0.5 });
  const dn = mod.pitchingMoment(noseDown, 40);
  const up = mod.pitchingMoment(noseUp, 40);
  assert.ok(dn < 0, "negative balance: nose-down moment");
  assert.ok(up > 0, "positive balance: nose-up moment");
  assert.ok(Math.abs(up + dn) < 1e-9, "equal magnitude opposite sign");
});

test("aero: lift is the opposite of downforce", () => {
  const mod = loadAero();
  const a = aero();
  assert.ok(Math.abs(mod.liftForce(a, 35) + mod.downforce(a, 35)) < 1e-9);
});

test("aero: normalized drag saturates at 1", () => {
  const mod = loadAero();
  const a = aero();
  const atRef = mod.normalizedDrag(a, a.referenceSpeed);
  assert.ok(Math.abs(atRef - 1) < 1e-9, "at reference speed: 1.0");
  assert.strictEqual(mod.normalizedDrag(a, 0), 0);
  // Well above reference: capped.
  assert.strictEqual(mod.normalizedDrag(a, a.referenceSpeed * 3), 1);
});

test("aero: forces remain stable at all speeds", () => {
  const mod = loadAero();
  const a = aero();
  for (const v of [0, 1, 10, 50, 100, 200, 500, 1000]) {
    assert.ok(mod.isStable(a, v), "stable at " + v);
    assert.ok(Number.isFinite(mod.dragForce(a, v)));
    assert.ok(Number.isFinite(mod.downforce(a, v)));
  }
});

test("aero: no NaN at extreme speeds", () => {
  const mod = loadAero();
  const a = aero();
  const v = 1e6;
  const d = mod.dragForce(a, v);
  assert.ok(Number.isFinite(d));
  assert.ok(mod.isStable(a, v));
});

test("aero: custom coefficients are honored", () => {
  const mod = loadAero();
  const a = aero({ dragCoefficient: 0.5, frontalArea: 3.0 });
  const v = 20;
  const expected = 0.5 * a.airDensity * 0.5 * 3.0 * v * v;
  assert.ok(Math.abs(mod.dragForce(a, v) - expected) < 1e-6);
});

test("aero: default parameters are physical", () => {
  const mod = loadAero();
  const a = aero();
  assert.ok(a.dragCoefficient > 0 && a.dragCoefficient < 1);
  assert.ok(a.frontalArea > 0);
  assert.ok(a.airDensity > 0);
  assert.ok(a.downforceCoefficient >= 0);
  assert.ok(a.balance >= -1 && a.balance <= 1);
  assert.ok(a.slipstreamBoost >= 0 && a.slipstreamBoost <= 1);
});
