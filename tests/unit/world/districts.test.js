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
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "terrain.js", "terrain_class.js", "road_graph.js", "road_geometry.js", "road_surface.js", "districts.js"]) {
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
  const districts = DA.districts.create(seed, terrain, classifier);
  return { DA, terrain, districts, surface, geo };
}

function roadCheck(surface, x, y) {
  for (const rec of surface.segments) {
    if (surface.pointToSegment(rec.segment, x, y).onRoad) return true;
  }
  return false;
}

test("districts: building generation is deterministic per seed and chunk", () => {
  const a = build(2468);
  const b = build(2468);
  const ba = a.districts.generateChunk(1, 1, 64, null);
  const bb = b.districts.generateChunk(1, 1, 64, null);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ba)), JSON.parse(JSON.stringify(bb)));
});

test("districts: buildings only appear in urban zones", () => {
  const { districts } = build(1357);
  const buildings = districts.generateChunk(0, 0, 64, null);
  for (const b of buildings) {
    assert.ok(districts.isUrban(b.x, b.y), "building outside urban zone");
  }
});

test("districts: buildings avoid road corridors", () => {
  const { districts, surface } = build(8642);
  const buildings = districts.generateChunk(0, 0, 64, (x, y) => roadCheck(surface, x, y));
  for (const b of buildings) {
    assert.ok(!roadCheck(surface, b.x, b.y), "building on a road");
    assert.ok(!roadCheck(surface, b.x + b.width, b.y), "building on a road (corner)");
  }
});

test("districts: footprints and heights are valid", () => {
  const { districts } = build(1111);
  const buildings = districts.generateChunk(0, 0, 64, null);
  for (const b of buildings) {
    assert.ok(b.width > 0 && b.width <= 10);
    assert.ok(b.depth > 0 && b.depth <= 10);
    assert.ok(b.height > 0);
    assert.ok(["residential", "commercial", "industrial"].includes(b.type));
    assert.strictEqual(b.district, "urban");
  }
});

test("districts: city field and zoning are deterministic", () => {
  const a = build(999);
  const b = build(999);
  for (let i = 0; i < 30; i++) {
    const x = i * 3.7 - 30, y = i * 2.1 - 20;
    assert.strictEqual(a.districts.cityField(x, y), b.districts.cityField(x, y));
    assert.strictEqual(a.districts.zoningAt(x, y), b.districts.zoningAt(x, y));
  }
});
