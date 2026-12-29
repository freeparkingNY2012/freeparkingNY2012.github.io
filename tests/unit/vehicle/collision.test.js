"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadCollision() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "collision.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "collision.js" });
  return DA.vehicleCollision;
}

function collision(overrides) {
  return loadCollision().createCollision(overrides);
}

test("collision: no collision when circles are separated", () => {
  const mod = loadCollision();
  const a = { x: 0, z: 0, radius: 1 };
  const b = { x: 5, z: 0, radius: 1 };
  assert.strictEqual(mod.circleVsCircle(a, b), null);
});

test("collision: touching circles detect a zero-depth contact", () => {
  const mod = loadCollision();
  const a = { x: 0, z: 0, radius: 1 };
  const b = { x: 2, z: 0, radius: 1 };
  const hit = mod.circleVsCircle(a, b);
  assert.ok(hit, "contact detected");
  assert.strictEqual(hit.depth, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(hit.normal)), [1, 0]);
});

test("collision: overlapping circles detect penetration", () => {
  const mod = loadCollision();
  const a = { x: 0, z: 0, radius: 1 };
  const b = { x: 1.2, z: 0, radius: 1 };
  const hit = mod.circleVsCircle(a, b);
  assert.ok(hit);
  assert.ok(hit.depth > 0 && Math.abs(hit.depth - 0.8) < 1e-9);
});

test("collision: resolution pushes the vehicle out and reflects velocity", () => {
  const mod = loadCollision();
  const c = collision();
  const a = { x: 0, z: 0, vx: -5, vz: 0, radius: 1 };
  const b = { x: 0.5, z: 0, radius: 1 };
  const hit = mod.resolveCollision(a, b, c);
  assert.ok(hit);
  // Vehicle pushed away from b along -x (b is to the +x side).
  assert.ok(a.x < 0, "position corrected away from obstacle: " + a.x);
  // Velocity reflected: moving left into a wall on the right must reverse.
  assert.ok(a.vx > 0, "velocity reflected: " + a.vx);
  // Speed reduced by friction loss.
  const speed = Math.hypot(a.vx, a.vz);
  assert.ok(speed < 5, "speed reduced after impact");
});

test("collision: no resolution when circles do not overlap", () => {
  const mod = loadCollision();
  const c = collision();
  const a = { x: 0, z: 0, vx: 1, vz: 0, radius: 1 };
  const b = { x: 5, z: 0, radius: 1 };
  assert.strictEqual(mod.resolveCollision(a, b, c), null);
  assert.strictEqual(a.x, 0);
  assert.strictEqual(a.vx, 1, "velocity unchanged without contact");
});

test("collision: segment collision detects penetration", () => {
  const mod = loadCollision();
  const vehicle = { x: 3.5, z: 0, radius: 1 };
  // Vertical wall at x = 4.
  const segment = { ax: 4, az: -5, bx: 4, bz: 5, normal: [1, 0] };
  const hit = mod.collideSegment(vehicle, segment);
  assert.ok(hit, "wall collision");
  assert.ok(hit.depth > 0, "penetration depth");
});

test("collision: segment collision skips nearby but non-penetrating vehicles", () => {
  const mod = loadCollision();
  const vehicle = { x: 1, z: 0, radius: 1 };
  const segment = { ax: 4, az: -5, bx: 4, bz: 5, normal: [1, 0] };
  assert.strictEqual(mod.collideSegment(vehicle, segment), null);
});

test("collision: segment resolution pushes the vehicle to the wall surface", () => {
  const mod = loadCollision();
  const c = collision();
  const vehicle = { x: 3.5, z: 0, vx: 3, vz: 0, radius: 1 };
  const segment = { ax: 4, az: -5, bx: 4, bz: 5, normal: [1, 0] };
  const hit = mod.resolveSegment(vehicle, segment, c);
  assert.ok(hit);
  // Vehicle center must sit exactly one radius from the wall.
  assert.ok(Math.abs(vehicle.x - 3) < 1e-9, "pushed to surface: " + vehicle.x);
  assert.ok(vehicle.vx <= 0, "velocity reversed: " + vehicle.vx);
});

test("collision: damage accumulates from impact speed", () => {
  const mod = loadCollision();
  const c = collision();
  mod.accumulateDamage(c, 100);
  assert.ok(c.damage > 0);
  assert.strictEqual(c.impactCount, 1);
  assert.strictEqual(c.lastImpactSpeed, 100);
});

test("collision: damage is capped at the damage cap", () => {
  const mod = loadCollision();
  const c = collision({ damagePerUnitSpeed: 0.01, damageCap: 1.0 });
  for (let i = 0; i < 50; i++) mod.accumulateDamage(c, 100);
  assert.strictEqual(c.damage, 1.0, "damage capped");
  assert.strictEqual(mod.isDrivable(c), false, "destroyed vehicle is not drivable");
});

test("collision: multiple impacts accumulate", () => {
  const mod = loadCollision();
  const c = collision();
  mod.accumulateDamage(c, 50);
  const mid = c.damage;
  mod.accumulateDamage(c, 50);
  assert.ok(c.damage > mid, "second impact adds damage");
  assert.strictEqual(c.impactCount, 2);
});

test("collision: handling modifier degrades with damage", () => {
  const mod = loadCollision();
  const c = collision();
  assert.strictEqual(mod.handlingModifier(c), 1.0, "pristine: full handling");
  c.damage = 0.5;
  assert.ok(mod.handlingModifier(c) < 1 && mod.handlingModifier(c) > 0);
  c.damage = 1.0;
  assert.ok(Math.abs(mod.handlingModifier(c) - (1 - c.handlingDegradation)) < 1e-9);
});

test("collision: applyHandlingModifier scales steering values", () => {
  const mod = loadCollision();
  const c = collision();
  c.damage = 0.5;
  const steer = mod.applyHandlingModifier(0.6, c);
  assert.ok(steer < 0.6 && steer > 0, "steering reduced by damage");
  assert.ok(Math.abs(steer - 0.6 * mod.handlingModifier(c)) < 1e-9);
});

test("collision: pristine vehicles stay drivable", () => {
  const mod = loadCollision();
  const c = collision();
  assert.strictEqual(mod.isDrivable(c), true);
});

test("collision: resetDamage restores pristine state", () => {
  const mod = loadCollision();
  const c = collision();
  mod.accumulateDamage(c, 200);
  assert.ok(c.damage > 0);
  mod.resetDamage(c);
  assert.strictEqual(c.damage, 0);
  assert.strictEqual(c.impactCount, 0);
  assert.strictEqual(c.lastImpactSpeed, 0);
  assert.strictEqual(mod.isDrivable(c), true);
});

test("collision: tunneling is detected for fast moves", () => {
  const mod = loadCollision();
  // 30 m/s at 1/30 s = 1 m per step, equal to a 1 m radius: borderline.
  assert.strictEqual(mod.needsSubstep(30, 1 / 30, 1), false);
  assert.strictEqual(mod.needsSubstep(60, 1 / 30, 1), true, "fast move needs sub-stepping");
  assert.strictEqual(mod.needsSubstep(10, 1 / 60, 1), false);
});

test("collision: repeated segment collisions do not jitter", () => {
  const mod = loadCollision();
  const c = collision();
  const vehicle = { x: 3.5, z: 0, vx: 3, vz: 0, radius: 1 };
  const segment = { ax: 4, az: -5, bx: 4, bz: 5, normal: [1, 0] };
  // First resolution pushes to the surface; subsequent frames without
  // re-entry must not move the vehicle further.
  mod.resolveSegment(vehicle, segment, c);
  const settledX = vehicle.x;
  for (let i = 0; i < 50; i++) {
    mod.resolveSegment(vehicle, segment, c);
  }
  assert.ok(Math.abs(vehicle.x - settledX) < 1e-9, "no drift after settling");
});
