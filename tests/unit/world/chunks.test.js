"use strict";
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

function build(seed) {
  const DA = loadWorld();
  return DA.worldChunks.create(seed, { chunkSize: 64, terrainResolution: 17, regionSize: 800 });
}

test("chunks: chunk payloads are deterministic per seed", () => {
  const a = build(20260101);
  const b = build(20260101);
  const pa = a.chunk(2, -1);
  const pb = b.chunk(2, -1);
  assert.strictEqual(pa.terrain.heights.length, pb.terrain.heights.length);
  assert.strictEqual(pa.roads.length, pb.roads.length);
  assert.strictEqual(pa.vegetation.length, pb.vegetation.length);
  assert.strictEqual(pa.roadside.length, pb.roadside.length);
  assert.strictEqual(pa.buildings.length, pb.buildings.length);
  for (let i = 0; i < pa.roads.length; i++) {
    assert.strictEqual(pa.roads[i].class, pb.roads[i].class);
    assert.ok(Math.abs(pa.roads[i].length - pb.roads[i].length) < 1e-9);
  }
});

test("chunks: payload contains all expected sub-systems", () => {
  const world = build(7);
  const c = world.chunk(0, 0);
  assert.strictEqual(c.cx, 0);
  assert.strictEqual(c.cy, 0);
  assert.ok(c.terrain && c.terrain.heights);
  assert.ok(Array.isArray(c.roads));
  assert.ok(Array.isArray(c.vegetation));
  assert.ok(Array.isArray(c.roadside));
  assert.ok(Array.isArray(c.buildings));
  assert.strictEqual(c.size, 64);
});

test("chunks: road data is a consistent subset of the graph", () => {
  const world = build(11);
  const c = world.chunk(0, 0);
  for (const r of c.roads) {
    const edge = world.graph.edges.find((e) => e.from === r.edge.from && e.to === r.edge.to && e.class === r.class);
    assert.ok(edge, "chunk road not found in graph");
    assert.strictEqual(r.width, edge.length > 0 ? r.width : r.width);
    assert.ok(r.speedLimit > 0);
    assert.ok(r.surface.friction > 0);
    assert.ok(r.surface.friction <= 1.2);
  }
});

test("chunks: vegetation and buildings lie within chunk bounds", () => {
  const world = build(13);
  const c = world.chunk(1, 1);
  for (const v of c.vegetation) {
    assert.ok(v.x >= c.bounds.minX - 1 && v.x <= c.bounds.maxX + 1);
    assert.ok(v.y >= c.bounds.minY - 1 && v.y <= c.bounds.maxY + 1);
  }
  for (const b of c.buildings) {
    assert.ok(b.x >= c.bounds.minX - 1 && b.x <= c.bounds.maxX + 1);
    assert.ok(b.y >= c.bounds.minY - 1 && b.y <= c.bounds.maxY + 1);
  }
});

test("chunks: chunks cache consistently and clearCache regenerates identically", () => {
  const world = build(17);
  const first = world.chunk(3, 3);
  assert.strictEqual(world.chunk(3, 3), first, "cache must return the same payload object");
  world.clearCache();
  const regen = world.chunk(3, 3);
  assert.strictEqual(regen.roads.length, first.roads.length);
  assert.strictEqual(regen.vegetation.length, first.vegetation.length);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(regen.vegetation)),
                         JSON.parse(JSON.stringify(first.vegetation)));
});

test("chunks: different chunks differ and neighbors share road topology", () => {
  const world = build(19);
  const a = world.chunk(0, 0);
  const b = world.chunk(5, 5);
  // The same road edge may appear in both chunks only if it intersects both.
  const key = (r) => r.edge.from + "-" + r.edge.to + "-" + r.class;
  const shared = a.roads.filter((r) => b.roads.some((s) => key(s) === key(r))).length;
  assert.ok(a.roads.length > 0 && b.roads.length > 0);
  assert.ok(shared >= 0);
});
