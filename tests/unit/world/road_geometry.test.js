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
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "terrain.js", "road_graph.js", "road_geometry.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function build(seed) {
  const DA = loadModules();
  const terrain = DA.terrain.create(seed, 64, 21);
  const graph = DA.roadGraph.create(seed, 500).generate();
  return { DA, graph, terrain, geo: DA.roadGeometry.create(seed, graph, terrain).build() };
}

test("road geometry: build is deterministic per seed", () => {
  const a = build(808);
  const b = build(808);
  assert.strictEqual(a.geo.segments.length, b.geo.segments.length);
  for (let i = 0; i < a.geo.segments.length; i++) {
    const sa = a.geo.segments[i], sb = b.geo.segments[i];
    // Edges live in separate vm contexts; compare by graph identity.
    assert.strictEqual(sa.edge.from, sb.edge.from);
    assert.strictEqual(sa.edge.to, sb.edge.to);
    assert.strictEqual(sa.edge.class, sb.edge.class);
    assert.ok(Math.abs(sa.width - sb.width) < 1e-9);
    assert.ok(Math.abs(sa.banking - sb.banking) < 1e-9);
    assert.strictEqual(sa.lanes, sb.lanes);
  }
});

test("road geometry: one segment per graph edge", () => {
  const { graph, geo } = build(4);
  assert.strictEqual(geo.segments.length, graph.edges.length);
  for (const seg of geo.segments) {
    assert.ok(seg.length > 0);
    assert.ok(seg.width >= 4 && seg.width <= 14);
    assert.ok(seg.lanes >= 1);
    assert.ok(seg.speedLimit > 0);
  }
});

test("road geometry: pointAt matches segment endpoints", () => {
  const { geo } = build(6);
  for (const seg of geo.segments) {
    const p0 = geo.pointAt(seg, 0);
    const p1 = geo.pointAt(seg, 1);
    assert.ok(Math.abs(p0[0] - seg.from.x) < 1e-9 && Math.abs(p0[1] - seg.from.y) < 1e-9);
    assert.ok(Math.abs(p1[0] - seg.to.x) < 1e-9 && Math.abs(p1[1] - seg.to.y) < 1e-9);
    // Midpoint must be halfway along the direction.
    const pm = geo.pointAt(seg, 0.5);
    assert.ok(Math.abs(pm[0] - (seg.from.x + seg.to.x) / 2) < 1e-9);
  }
});

test("road geometry: lane centers lie within the road width", () => {
  const { geo } = build(12);
  for (const seg of geo.segments) {
    for (let i = 0; i < seg.lanes; i++) {
      const lc = geo.laneCenter(seg, i);
      const dx = lc[0] - seg.from.x, dy = lc[1] - seg.from.y;
      // Lateral component relative to direction.
      const along = dx * seg.dir[0] + dy * seg.dir[1];
      const lateral = dx * (-seg.dir[1]) + dy * seg.dir[0];
      assert.ok(Math.abs(along) < 1e-9, "lane center must be at segment start");
      assert.ok(Math.abs(lateral) <= seg.width / 2 + 1e-6, "lane center outside road: " + lateral);
    }
  }
});

test("road geometry: markings follow lane data", () => {
  const { geo } = build(13);
  for (const seg of geo.segments) {
    assert.strictEqual(seg.markings.centerLines, Math.max(0, seg.lanes - 1));
    assert.strictEqual(seg.markings.edgeLines, 2);
    if (seg.lanes <= 1) assert.strictEqual(seg.markings.lineType, "none");
    else assert.strictEqual(seg.markings.lineType, "dashed");
  }
});

test("road geometry: banking is bounded and crown data is valid", () => {
  const { geo } = build(14);
  for (const seg of geo.segments) {
    assert.ok(seg.banking >= 0 && seg.banking < 0.6);
    assert.ok(seg.crown.height > 0);
    assert.ok(seg.crown.crossSlope > 0);
  }
});

test("road geometry: ofEdge lookups match segments", () => {
  const { graph, geo } = build(15);
  for (const seg of geo.segments) {
    assert.strictEqual(geo.ofEdge(seg.edge), seg);
  }
});
