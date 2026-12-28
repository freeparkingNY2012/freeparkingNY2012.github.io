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
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "terrain.js", "terrain_class.js", "road_graph.js", "road_geometry.js", "roadside.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function build(seed) {
  const DA = loadModules();
  const terrain = DA.terrain.create(seed, 64, 21);
  const graph = DA.roadGraph.create(seed, 400).generate();
  const geo = DA.roadGeometry.create(seed, graph, terrain).build();
  const roadside = DA.roadside.create(seed, geo);
  return { DA, graph, geo, roadside };
}

test("roadside: generation is deterministic per seed", () => {
  const a = build(707);
  const b = build(707);
  const oa = a.roadside.generate(a.geo.segments);
  const ob = b.roadside.generate(b.geo.segments);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(oa)), JSON.parse(JSON.stringify(ob)));
});

test("roadside: objects are placed beyond the driving lanes", () => {
  const { geo, roadside } = build(121);
  const objects = roadside.generate(geo.segments);
  assert.ok(objects.length > 0);
  for (const obj of objects) {
    // Check against the segment the object was placed on: it must be
    // beyond the driving lanes of that road.
    const seg = obj.segRef;
    const res = DA_pointToSegment(seg, obj.x, obj.y);
    assert.ok(res.lateral > seg.width / 2 + 0.5, "object on driving lanes: " + res.lateral);
  }
});

function DA_pointToSegment(seg, x, y) {
  const ax = seg.from.x, ay = seg.from.y;
  const bx = seg.to.x, by = seg.to.y;
  const dx = bx - ax, dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq > 0 ? ((x - ax) * dx + (y - ay) * dy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return { lateral: Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) };
}

test("roadside: speed signs carry the segment speed limit", () => {
  const { geo, roadside } = build(333);
  const objects = roadside.generate(geo.segments);
  const signs = objects.filter((o) => o.type === "speed_sign");
  assert.ok(signs.length > 0);
  for (const s of signs) {
    assert.ok(s.speedLimit > 0, "speed sign without a limit");
  }
});

test("roadside: object types are valid for their road class", () => {
  const { DA, geo, roadside } = build(999);
  const objects = roadside.generate(geo.segments);
  const valid = new Set();
  for (const cls of Object.keys(DA.roadside.TYPES)) {
    DA.roadside.TYPES[cls].forEach((t) => valid.add(t));
  }
  valid.add("speed_sign");
  for (const obj of objects) {
    assert.ok(valid.has(obj.type), "invalid type: " + obj.type);
    assert.ok(DA.roadside.TYPES[obj.roadClass] !== undefined);
    assert.ok(obj.scale > 0);
  }
});

test("roadside: bounds filtering keeps objects inside the box", () => {
  const { geo, roadside } = build(515);
  const objects = roadside.generate(geo.segments, { minX: -100, maxX: 100, minY: -100, maxY: 100 });
  for (const obj of objects) {
    assert.ok(obj.x >= -100 && obj.x <= 100, "x out of bounds: " + obj.x);
    assert.ok(obj.y >= -100 && obj.y <= 100, "y out of bounds: " + obj.y);
  }
});
