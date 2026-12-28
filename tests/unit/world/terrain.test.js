"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadTerrain() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "terrain_noise.js", "terrain.js"]) {
    const dir = f === "math.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA.terrain;
}

function eq(actual, expected) {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)));
}

test("terrain: chunks are deterministic per seed and coordinates", () => {
  const mod = loadTerrain();
  const a = mod.create(555, 64, 17);
  const b = mod.create(555, 64, 17);
  const ca = a.chunk(3, -2);
  const cb = b.chunk(3, -2);
  eq(Array.from(ca.heights), Array.from(cb.heights));
  assert.strictEqual(ca.cx, 3);
  assert.strictEqual(ca.cy, -2);
  assert.strictEqual(ca.heights.length, 17 * 17);
});

test("terrain: adjacent chunks agree with the global noise at boundary samples", () => {
  const mod = loadTerrain();
  const t = mod.create(9, 64, 33);
  const left = t.chunk(0, 0);
  const right = t.chunk(1, 0);
  // The rightmost stored column of the left chunk and the leftmost stored
  // column of the right chunk must equal the global noise at their exact
  // world coordinates (they sample the same deterministic field).
  for (let j = 0; j < left.resolution; j++) {
    const wy = ((j + 0.5) / left.resolution) * 64;
    // Exact stored boundary columns: left's last column, right's first column.
    const storedLeft = left.heights[j * left.resolution + (left.resolution - 1)];
    const storedRight = right.heights[j * right.resolution];
    assert.ok(Math.abs(storedLeft - t.heightAt(64 - (0.5 / left.resolution) * 64, wy)) < 0.01,
      "left boundary mismatch at j=" + j);
    assert.ok(Math.abs(storedRight - t.heightAt(64 + (0.5 / right.resolution) * 64, wy)) < 0.01,
      "right boundary mismatch at j=" + j);
  }
});

test("terrain: chunk heights are bounded and finite", () => {
  const mod = loadTerrain();
  const t = mod.create(1, 64, 21);
  const c = t.chunk(-1, -1);
  for (let i = 0; i < c.heights.length; i++) {
    const h = c.heights[i];
    assert.ok(Number.isFinite(h), "non-finite height");
    assert.ok(h >= c.min && h <= c.max);
  }
  assert.ok(c.min < c.max);
});

test("terrain: sampleChunk interpolates within chunk bounds", () => {
  const mod = loadTerrain();
  const t = mod.create(3, 64, 9);
  const c = t.chunk(0, 0);
  const corners = [
    t.sampleChunk(c, 0, 0),
    t.sampleChunk(c, 1, 0),
    t.sampleChunk(c, 0, 1),
    t.sampleChunk(c, 1, 1),
  ];
  for (const v of corners) assert.ok(v >= c.min - 1e-4 && v <= c.max + 1e-4);
  // Center sample must be within chunk elevation range.
  const center = t.sampleChunk(c, 0.5, 0.5);
  assert.ok(center >= c.min && center <= c.max);
});

test("terrain: clearCache forces regeneration with identical results", () => {
  const mod = loadTerrain();
  const t = mod.create(8, 64, 13);
  const before = Array.from(t.chunk(2, 2).heights);
  t.clearCache();
  const after = Array.from(t.chunk(2, 2).heights);
  eq(before, after);
});
