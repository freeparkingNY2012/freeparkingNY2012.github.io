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
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "terrain.js", "terrain_class.js", "road_graph.js", "road_geometry.js", "road_surface.js"]) {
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
  const graph = DA.roadGraph.create(seed, 500).generate();
  const geo = DA.roadGeometry.create(seed, graph, terrain).build();
  const surface = DA.roadSurface.create(seed, geo, classifier).build();
  return { DA, graph, geo, surface };
}

test("road surface: build is deterministic per seed", () => {
  const a = build(606);
  const b = build(606);
  assert.strictEqual(a.surface.segments.length, b.surface.segments.length);
  for (let i = 0; i < a.surface.segments.length; i++) {
    const sa = a.surface.segments[i].surface, sb = b.surface.segments[i].surface;
    assert.ok(Math.abs(sa.friction - sb.friction) < 1e-9);
    assert.strictEqual(sa.material, sb.material);
  }
});

test("road surface: friction values are within valid ranges", () => {
  const { surface } = build(18);
  for (const rec of surface.segments) {
    assert.ok(rec.surface.friction > 0 && rec.surface.friction <= 1.2,
      "friction out of range: " + rec.surface.friction);
    assert.ok(rec.surface.roughness >= 0 && rec.surface.roughness <= 1);
  }
});

test("road surface: collision polygons match segment width", () => {
  const { geo, surface } = build(19);
  for (const seg of geo.segments) {
    const poly = surface.collisionPolygon(seg);
    assert.strictEqual(poly.length, 4);
    // The polygon's lateral extent must equal the road width.
    const perp = [-seg.dir[1], seg.dir[0]];
    const fl = poly[0], fr = poly[1];
    const lateralSpan = Math.abs((fl[0] - fr[0]) * perp[0] + (fl[1] - fr[1]) * perp[1]);
    assert.ok(Math.abs(lateralSpan - seg.width) < 1e-6, "width mismatch: " + lateralSpan);
  }
});

test("road surface: sampled points lie on the collision surface", () => {
  const { geo, surface } = build(20);
  for (const seg of geo.segments) {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      for (const la of [-1, -0.5, 0, 0.5, 1]) {
        const p = surface.surfacePoint(seg, t, la);
        const check = surface.pointToSegment(seg, p[0], p[1]);
        assert.ok(check.onRoad, "sampled point off road: t=" + t + " la=" + la);
        assert.ok(Math.abs(check.lateral - Math.abs(la) * seg.width / 2) < 1e-6);
      }
    }
  }
});

test("road surface: pointToSegment rejects points off the road", () => {
  const { geo, surface } = build(21);
  const seg = geo.segments[0];
  const center = surface.surfacePoint(seg, 0.5, 0);
  // Far off the road laterally must be rejected.
  const far = [center[0] + 1000, center[1]];
  const res = surface.pointToSegment(seg, far[0], far[1]);
  assert.strictEqual(res.onRoad, false);
  // A point on the centerline is accepted.
  assert.strictEqual(surface.pointToSegment(seg, center[0], center[1]).onRoad, true);
});

test("road surface: ofEdge lookups match segments", () => {
  const { geo, surface } = build(22);
  for (const rec of surface.segments) {
    assert.strictEqual(surface.ofEdge(rec.segment.edge), rec);
  }
});
