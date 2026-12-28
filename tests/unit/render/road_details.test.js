"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadDetails() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "road_details.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "road_details.js" });
  return DA.renderRoadDetails;
}

function makeSeg(cls, width, lanes) {
  return {
    from: { x: 0, y: 0 },
    to: { x: 0, y: 100 },
    dir: [0, 1],
    width,
    lanes,
    class: cls,
    markings: {
      centerLines: Math.max(0, lanes - 1),
      edgeLines: 2,
      lineType: lanes > 1 ? "dashed" : "none",
    },
  };
}

test("road details: markings count matches lane configuration", () => {
  const mod = loadDetails();
  const seg = makeSeg("arterial", 12, 3);
  const lines = mod.buildMarkings(seg);
  // 2 center lines + 2 edges.
  assert.strictEqual(lines.length, 4);
  assert.strictEqual(lines.filter((l) => l.type === "dashed").length, 2);
  assert.strictEqual(lines.filter((l) => l.type === "solid").length, 2);
});

test("road details: single-lane road has only solid edge lines", () => {
  const mod = loadDetails();
  const seg = makeSeg("local", 6, 1);
  const lines = mod.buildMarkings(seg);
  assert.strictEqual(lines.length, 2);
  for (const l of lines) assert.strictEqual(l.type, "solid");
});

test("road details: center lines sit at lane boundaries", () => {
  const mod = loadDetails();
  // 3 lanes of width 4: boundaries at -2 and +2 from centerline.
  const seg = makeSeg("highway", 12, 3);
  const lines = mod.buildMarkings(seg);
  const center = lines.filter((l) => l.type === "dashed");
  for (const c of center) {
    assert.ok(Math.abs(Math.abs(c.from[0]) - 2) < 1e-9, "boundary at lane edge: " + c.from[0]);
    // Lines run along the segment direction (z).
    assert.ok(Math.abs(c.from[1]) < 1e-9 && Math.abs(c.to[1] - 100) < 1e-9);
  }
});

test("road details: edge lines are at the road edges", () => {
  const mod = loadDetails();
  const seg = makeSeg("arterial", 10, 2);
  const lines = mod.buildMarkings(seg);
  const edges = lines.filter((l) => l.type === "solid");
  for (const e of edges) {
    assert.ok(Math.abs(Math.abs(e.from[0]) - 5) < 1e-9, "edge at half width: " + e.from[0]);
  }
});

test("road details: signs convert roadside objects to render data", () => {
  const mod = loadDetails();
  const speed = mod.buildSign({
    x: 5, y: 10, type: "speed_sign", rotation: 0.5, scale: 1.2, roadClass: "arterial", speedLimit: 55,
  });
  assert.strictEqual(speed.kind, "sign");
  assert.strictEqual(speed.subKind, "speed");
  assert.strictEqual(speed.text, "55");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(speed.position)), [5, 0, 10]);

  const barrier = mod.buildSign({ x: 0, y: 0, type: "barrier", rotation: 0, scale: 1, roadClass: "highway" });
  assert.strictEqual(barrier.kind, "barrier");

  const generic = mod.buildSign({ x: 0, y: 0, type: "sign", rotation: 0, scale: 1, roadClass: "local" });
  assert.strictEqual(generic.subKind, "generic");
});

test("road details: details are culled by camera distance", () => {
  const mod = loadDetails();
  const roads = [makeSeg("arterial", 12, 3)];
  const roadside = [
    { x: 0, y: 10, type: "speed_sign", rotation: 0, scale: 1, roadClass: "arterial", speedLimit: 55 },
  ];
  // Camera far away: nothing survives.
  const far = mod.buildDetails(roads, roadside, [100000, 0, 100000]);
  assert.strictEqual(far.markings.length, 0);
  assert.strictEqual(far.signs.length, 0);
  // Camera close: everything survives.
  const near = mod.buildDetails(roads, roadside, [0, 0, 50]);
  assert.ok(near.markings.length > 0);
  assert.strictEqual(near.signs.length, 1);
});

test("road details: detail entries carry distance for LOD sorting", () => {
  const mod = loadDetails();
  const roads = [makeSeg("arterial", 12, 3)];
  const roadside = [];
  const res = mod.buildDetails(roads, roadside, [0, 0, 10]);
  for (const m of res.markings) {
    assert.ok(m.distance > 0 && m.distance <= mod.CULL.markings);
    assert.ok(m.segClass);
  }
});

test("road details: dash pattern distinguishes dashed from solid", () => {
  const mod = loadDetails();
  assert.strictEqual(mod.dashPattern("dashed").on, 0.6);
  assert.strictEqual(mod.dashPattern("solid").on, 1.0);
});
