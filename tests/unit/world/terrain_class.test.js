"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadWorld() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "terrain.js", "terrain_class.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function eq(actual, expected) {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)));
}

test("terrain class: classification is deterministic per seed", () => {
  const DA = loadWorld();
  const terrain = DA.terrain.create(42, 64, 25);
  const c1 = DA.terrainClass.create(42, terrain);
  const c2 = DA.terrainClass.create(42, terrain);
  for (let i = 0; i < 40; i++) {
    const x = i * 1.7 - 20, y = i * 0.9 - 15;
    eq(c1.classify(x, y), c2.classify(x, y));
  }
});

test("terrain class: each class yields valid material parameters", () => {
  const DA = loadWorld();
  const terrain = DA.terrain.create(7, 64, 25);
  const clf = DA.terrainClass.create(7, terrain);
  const seen = new Set();
  const valid = ["water", "rock", "forest", "meadow", "agriculture", "desert", "urban"];
  for (let i = 0; i < 400; i++) {
    const c = clf.classify(i * 2.3 - 30, i * 1.1 - 20);
    seen.add(c.name);
    assert.ok(c.friction > 0 && c.friction <= 1, "friction out of range: " + c.friction);
    assert.ok(c.roughness >= 0 && c.roughness <= 1);
    assert.strictEqual(c.color.length, 3);
    assert.ok(c.vegetation >= 0 && c.vegetation <= 1);
    assert.ok(valid.includes(c.name));
  }
  assert.ok(seen.size >= 3, "expected several terrain classes, got " + seen.size);
});

test("terrain class: the lowest elevation band classifies as water", () => {
  const DA = loadWorld();
  // Rule test with a deterministic heightfield stub: whatever the generator
  // does elsewhere, anything under the water line must read as water.
  const stub = { heightAt: (x, y) => 95 - ((x * 7 + y * 13) % 20), gradeAt: () => 0 };
  const clf = DA.terrainClass.create(11, stub);
  let minElev = Infinity, minClass = null;
  for (let i = 0; i < 400; i++) {
    const c = clf.classify(i * 3.1 - 60, i * 2.1 - 40);
    if (c.elevation < minElev) { minElev = c.elevation; minClass = c.name; }
  }
  assert.ok(minElev < 95, "stub never went below the water line: " + minElev);
  assert.strictEqual(minClass, "water");
});

test("terrain class: water is a reachable class of the real generator", () => {
  const DA = loadWorld();
  // The generator claim that matters for gameplay: over a normal region there
  // ARE lakes. Sampling a fixed seed rather than an arbitrary one keeps this
  // deterministic and honest about what it guarantees.
  const terrain = DA.terrain.create(2026, 64, 25);
  const clf = DA.terrainClass.create(2026, terrain);
  let water = 0, samples = 0, minElev = Infinity;
  for (let i = 0; i < 40; i++) {
    for (let j = 0; j < 40; j++) {
      const c = clf.classify(i * 149 - 2980, j * 173 - 3460);
      samples++;
      if (c.name === "water") water++;
      if (c.elevation < minElev) minElev = c.elevation;
    }
  }
  assert.ok(water > 0, "no water found in a 6 km region");
  assert.ok(water / samples < 0.3, "too flooded: " + (water / samples * 100).toFixed(1) + "%");
  assert.ok(minElev < 95, "generator floor never reaches the water line: " + minElev.toFixed(1));
});

test("terrain class: classification is a stable pure function of position", () => {
  const DA = loadWorld();
  const terrain = DA.terrain.create(3, 64, 25);
  const clf = DA.terrainClass.create(3, terrain);
  for (let i = 0; i < 50; i++) {
    const x = i * 1.3 - 15, y = i * 0.7 - 10;
    eq(clf.classify(x, y), clf.classify(x, y));
  }
});

test("terrain class: materialAt returns the same parameters as classify", () => {
  const DA = loadWorld();
  const terrain = DA.terrain.create(5, 64, 25);
  const clf = DA.terrainClass.create(5, terrain);
  const c = clf.classify(12.5, -7.25);
  const m = clf.materialAt(12.5, -7.25);
  assert.strictEqual(m.name, c.name);
  assert.strictEqual(m.friction, c.friction);
  assert.strictEqual(m.roughness, c.roughness);
  eq(m.color, c.color);
});
