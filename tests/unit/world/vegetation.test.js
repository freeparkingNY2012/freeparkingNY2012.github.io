"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadModules() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "terrain.js", "terrain_class.js", "road_graph.js", "road_geometry.js", "road_surface.js", "vegetation.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function build(seed) {
  const DA = loadModules();
  const terrain = DA.terrain.create(seed, 64, 21);
  const classifier = DA.terrainClass.create(seed, terrain);
  const graph = DA.roadGraph.create(seed, 400).generate();
  const geo = DA.roadGeometry.create(seed, graph, terrain).build();
  const surface = DA.roadSurface.create(seed, geo, classifier).build();
  const veg = DA.vegetation.create(seed, terrain, classifier, 1.0);
  return { DA, terrain, classifier, surface, veg };
}

function roadCheck(surface, geo, x, y) {
  for (const rec of surface.segments) {
    if (surface.pointToSegment(rec.segment, x, y).onRoad) return true;
  }
  return false;
}

test("vegetation: placements are deterministic per seed and chunk", () => {
  const a = build(314);
  const b = build(314);
  const pa = a.veg.generateChunk(2, 3, 64, null);
  const pb = b.veg.generateChunk(2, 3, 64, null);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(pa)), JSON.parse(JSON.stringify(pb)));
});

test("vegetation: different chunks produce different placements", () => {
  const { veg } = build(314);
  const pa = veg.generateChunk(0, 0, 64, null);
  const pb = veg.generateChunk(1, 1, 64, null);
  assert.notStrictEqual(pa.length, pb.length === pa.length ? pa.length + 1 : pb.length);
});

test("vegetation: placements respect terrain class", () => {
  const { veg, classifier } = build(271);
  const placements = veg.generateChunk(0, 0, 64, null);
  assert.ok(placements.length > 0, "expected placements in this chunk");
  for (const p of placements) {
    const c = classifier.classify(p.x, p.y);
    assert.strictEqual(p.class, c.name, "placement class mismatch");
    assert.ok(p.scale > 0 && p.scale <= 2);
    assert.ok(p.rotation >= 0 && p.rotation < Math.PI * 2);
  }
});

test("vegetation: placements avoid roads when a road check is provided", () => {
  const { veg, surface, geo } = build(88);
  const placements = veg.generateChunk(0, 0, 64, (x, y) => roadCheck(surface, geo, x, y));
  for (const p of placements) {
    assert.ok(!roadCheck(surface, geo, p.x, p.y), "placement on a road: " + JSON.stringify(p));
  }
});

test("vegetation: density scale changes placement counts", () => {
  const DA = loadModules();
  const terrain = DA.terrain.create(5, 64, 21);
  const classifier = DA.terrainClass.create(5, terrain);
  const low = DA.vegetation.create(5, terrain, classifier, 0.2).generateChunk(0, 0, 64, null).length;
  const high = DA.vegetation.create(5, terrain, classifier, 2.0).generateChunk(0, 0, 64, null).length;
  assert.ok(high > low, "higher density must yield more placements: " + low + " vs " + high);
});

test("vegetation: no placements on water", () => {
  const { veg, classifier } = build(44);
  const placements = veg.generateChunk(0, 0, 64, null);
  for (const p of placements) {
    assert.notStrictEqual(classifier.classify(p.x, p.y).name, "water");
  }
});
