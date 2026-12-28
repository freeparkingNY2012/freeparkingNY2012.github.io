"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadTerrainMesh() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "terrain_mesh.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "terrain_mesh.js" });
  return DA.renderTerrainMesh;
}

function makeChunk(cx, cy, size, res) {
  const heights = new Float32Array(res * res);
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      heights[j * res + i] = 10 + Math.sin(i * 0.3) * 2 + Math.cos(j * 0.3) * 2;
    }
  }
  return { cx, cy, size, heights };
}

test("terrain mesh: vertices follow the heightfield", () => {
  const mod = loadTerrainMesh();
  const chunk = makeChunk(0, 0, 64, 9);
  const mesh = mod.buildMesh(chunk, 1);
  const cells = mesh.cells;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const vi = j * cells + i;
      const expected = chunk.heights[j * 9 + i];
      assert.ok(Math.abs(mesh.positions[vi * 3 + 1] - expected) < 1e-6,
        "vertex height mismatch at " + i + "," + j);
    }
  }
});

test("terrain mesh: flat terrain produces upward-facing normals", () => {
  const mod = loadTerrainMesh();
  const flat = makeChunk(0, 0, 64, 5);
  flat.heights.fill(5);
  const mesh = mod.buildMesh(flat, 1);
  for (let v = 0; v < mesh.normals.length / 3; v++) {
    assert.ok(Math.abs(mesh.normals[v * 3 + 1] - 1) < 1e-6, "flat normal must point up");
  }
});

test("terrain mesh: normals are unit length and consistent", () => {
  const mod = loadTerrainMesh();
  const chunk = makeChunk(0, 0, 64, 9);
  const mesh = mod.buildMesh(chunk, 1);
  for (let v = 0; v < mesh.normals.length / 3; v++) {
    const m = Math.hypot(mesh.normals[v * 3], mesh.normals[v * 3 + 1], mesh.normals[v * 3 + 2]);
    assert.ok(Math.abs(m - 1) < 1e-6, "normal not unit: " + m);
  }
});

test("terrain mesh: LOD reduces triangle count with distance", () => {
  const mod = loadTerrainMesh();
  const chunk = makeChunk(0, 0, 64, 17);
  const close = mod.buildMeshAtLOD(chunk, 100);
  const mid = mod.buildMeshAtLOD(chunk, 300);
  const far = mod.buildMeshAtLOD(chunk, 800);
  assert.ok(close.triangleCount > mid.triangleCount, "LOD must reduce triangles");
  assert.ok(mid.triangleCount > far.triangleCount, "farther LOD must be cheaper");
  assert.ok(close.lod < mid.lod);
  assert.ok(mid.lod < far.lod);
});

test("terrain mesh: deterministic per chunk and LOD", () => {
  const mod = loadTerrainMesh();
  const a = mod.buildMesh(makeChunk(1, 2, 64, 9), 1);
  const b = mod.buildMesh(makeChunk(1, 2, 64, 9), 1);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(Array.from(a.indices))), JSON.parse(JSON.stringify(Array.from(b.indices))));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(Array.from(a.positions))), JSON.parse(JSON.stringify(Array.from(b.positions))));
});

test("terrain mesh: indices are valid and complete", () => {
  const mod = loadTerrainMesh();
  const chunk = makeChunk(0, 0, 64, 9);
  const mesh = mod.buildMesh(chunk, 1);
  const maxV = mesh.cells * mesh.cells;
  for (const idx of mesh.indices) {
    assert.ok(idx >= 0 && idx < maxV, "index out of range: " + idx);
  }
  assert.strictEqual(mesh.indices.length, mesh.triangleCount * 3);
  assert.strictEqual(mesh.indices.length % 3, 0);
});

test("terrain mesh: cache returns identical meshes and clears correctly", () => {
  const mod = loadTerrainMesh();
  const builder = new mod.TerrainMeshBuilder();
  const chunk = makeChunk(3, 3, 64, 9);
  const m1 = builder.meshFor(chunk, 150);
  const m2 = builder.meshFor(chunk, 150);
  assert.strictEqual(m1, m2, "cache must return the same mesh");
  const far = builder.meshFor(chunk, 900);
  assert.notStrictEqual(m1, far, "different LOD must not share cache entries");
  builder.clear();
  const regen = builder.meshFor(chunk, 150);
  assert.strictEqual(regen.triangleCount, m1.triangleCount);
});
