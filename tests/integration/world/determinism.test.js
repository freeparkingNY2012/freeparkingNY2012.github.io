"use strict";
// Integration: deterministic regeneration (task 2.3.3.1).
// A chunk regenerated after cache clear must be identical to the original,
// and two world instances with the same seed must agree chunk-for-chunk.
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const WORLD_FILES = [
  "math.js", "rng.js", "terrain_noise.js", "terrain.js", "terrain_class.js",
  "road_graph.js", "intersections.js", "interchanges.js", "road_geometry.js",
  "road_surface.js", "vegetation.js", "roadside.js", "districts.js", "weather.js",
  "chunks.js",
];

function loadWorld() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of WORLD_FILES) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function fingerprint(chunk) {
  return JSON.stringify({
    terrain: Array.from(chunk.terrain.heights),
    roads: chunk.roads.map((r) => [r.edge.from, r.edge.to, r.class, r.width, r.lanes, r.speedLimit]),
    vegetation: chunk.vegetation,
    roadside: chunk.roadside,
    buildings: chunk.buildings,
  });
}

test("determinism: regenerated chunks are identical after cache clear", () => {
  const DA = loadWorld();
  const world = DA.worldChunks.create(4242, { chunkSize: 64, terrainResolution: 17, regionSize: 800 });
  const first = world.chunk(1, 1);
  const fp1 = fingerprint(first);
  world.clearCache();
  const regen = world.chunk(1, 1);
  assert.strictEqual(fingerprint(regen), fp1);
});

test("determinism: two world instances with the same seed agree", () => {
  const a = loadWorld();
  const b = loadWorld();
  const worldA = a.worldChunks.create(909, { chunkSize: 64, terrainResolution: 17, regionSize: 800 });
  const worldB = b.worldChunks.create(909, { chunkSize: 64, terrainResolution: 17, regionSize: 800 });
  for (const [cx, cy] of [[0, 0], [1, -1], [-2, 3], [2, 2]]) {
    assert.strictEqual(fingerprint(worldA.chunk(cx, cy)), fingerprint(worldB.chunk(cx, cy)),
      "chunk mismatch at " + cx + "," + cy);
  }
});

test("determinism: different seeds produce different worlds", () => {
  const DA = loadWorld();
  const worldA = DA.worldChunks.create(1, { chunkSize: 64, terrainResolution: 17, regionSize: 800 });
  const worldB = DA.worldChunks.create(2, { chunkSize: 64, terrainResolution: 17, regionSize: 800 });
  assert.notStrictEqual(fingerprint(worldA.chunk(0, 0)), fingerprint(worldB.chunk(0, 0)));
});

test("determinism: road graph connectivity holds across regeneration", () => {
  const DA = loadWorld();
  const world = DA.worldChunks.create(777, { chunkSize: 64, terrainResolution: 17, regionSize: 800 });
  assert.ok(world.graph.isConnected());
  world.clearCache();
  assert.ok(world.graph.isConnected(), "graph must stay connected after regeneration");
});
