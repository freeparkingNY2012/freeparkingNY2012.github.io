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

test("terrain class: the lowest sampled elevation classifies as water", () => {
  const DA = loadWorld();
  const terrain = DA.terrain.create(11, 64, 25);
  const clf = DA.terrainClass.create(11, terrain);
  let minElev = Infinity, minClass = null;
  for (let i = 0; i < 400; i++) {
    const c = clf.classify(i * 3.1 - 60, i * 2.1 - 40);
    if (c.elevation < minElev) { minElev = c.elevation; minClass = c.name; }
  }
  assert.strictEqual(minClass, "water");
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
