"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadTerrainNoise() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "world", "terrain_noise.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "terrain_noise.js" });
  return DA.terrainNoise;
}

test("terrain noise: same seed yields identical fields", () => {
  const mod = loadTerrainNoise();
  const a = mod.create(12345);
  const b = mod.create(12345);
  for (let i = 0; i < 50; i++) {
    const x = i * 0.7 - 10, y = i * 0.31 - 5;
    assert.strictEqual(a.noise2(x, y), b.noise2(x, y));
    assert.strictEqual(a.elevation(x, y), b.elevation(x, y));
  }
});

test("terrain noise: different seeds yield different fields", () => {
  const mod = loadTerrainNoise();
  const a = mod.create(1);
  const b = mod.create(2);
  let diff = false;
  for (let i = 0; i < 50; i++) {
    if (a.noise2(i * 0.5, i * 0.25) !== b.noise2(i * 0.5, i * 0.25)) { diff = true; break; }
  }
  assert.ok(diff);
});

test("terrain noise: values are bounded and smooth", () => {
  const mod = loadTerrainNoise();
  const n = mod.create(7);
  for (let i = 0; i < 200; i++) {
    const v = n.noise2(i * 0.13, i * 0.07);
    assert.ok(v >= 0 && v <= 1, "noise out of [0,1]: " + v);
  }
  // Smoothness: adjacent samples differ by a small amount.
  const v1 = n.elevation(10, 10);
  const v2 = n.elevation(10.01, 10);
  assert.ok(Math.abs(v1 - v2) < 2.0, "elevation jump too large: " + Math.abs(v1 - v2));
});

test("terrain noise: grade is consistent with elevation differences", () => {
  const mod = loadTerrainNoise();
  const n = mod.create(99);
  const g = n.grade(5, 5, 2);
  const e1 = n.elevation(7, 5), e2 = n.elevation(3, 5);
  const expectedSlope = Math.atan2(Math.abs(e1 - e2), 4);
  assert.ok(Math.abs(g - expectedSlope) < 0.2, "grade mismatch: " + g + " vs " + expectedSlope);
  assert.ok(g >= 0 && g < Math.PI / 2);
});

test("terrain noise: hash is deterministic per seed and lattice point", () => {
  const mod = loadTerrainNoise();
  assert.strictEqual(mod.hashInt(42, 3, 4), mod.hashInt(42, 3, 4));
  assert.notStrictEqual(mod.hashInt(42, 3, 4), mod.hashInt(43, 3, 4));
  assert.notStrictEqual(mod.hashInt(42, 3, 4), mod.hashInt(42, 3, 5));
  const h = mod.hashInt(42, 3, 4);
  assert.ok(h >= 0 && h < 1);
});
