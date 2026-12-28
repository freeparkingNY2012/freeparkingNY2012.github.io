"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadGraph() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "road_graph.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA.roadGraph;
}

function build(seed, size) {
  const mod = loadGraph();
  return mod.create(seed, size).generate();
}

test("road graph: same seed yields identical graph", () => {
  const a = build(1234, 600);
  const b = build(1234, 600);
  assert.strictEqual(a.nodes.length, b.nodes.length);
  assert.strictEqual(a.edges.length, b.edges.length);
  for (let i = 0; i < a.nodes.length; i++) {
    assert.ok(Math.abs(a.nodes[i].x - b.nodes[i].x) < 1e-9);
    assert.ok(Math.abs(a.nodes[i].y - b.nodes[i].y) < 1e-9);
  }
});

test("road graph: different seeds yield different graphs", () => {
  const a = build(1, 600);
  const b = build(2, 600);
  // Fingerprint: sum of all node coordinates and edge lengths.
  let fpA = 0, fpB = 0;
  for (const n of a.nodes) fpA += n.x * 1000 + n.y;
  for (const n of b.nodes) fpB += n.x * 1000 + n.y;
  assert.notStrictEqual(fpA, fpB);
});

test("road graph: the graph is connected", () => {
  const g = build(77, 800);
  assert.ok(g.nodes.length > 0);
  assert.ok(g.edges.length > 0);
  assert.ok(g.isConnected(), "graph must be fully connected");
});

test("road graph: all hierarchy classes are present", () => {
  const g = build(55, 800);
  const classes = new Set();
  for (const e of g.edges) classes.add(e.class);
  for (const cls of ["interstate", "highway", "arterial", "collector", "local"]) {
    assert.ok(classes.has(cls), "missing class: " + cls);
  }
});

test("road graph: edges reference valid nodes with positive length", () => {
  const g = build(9, 600);
  const ids = new Set(g.nodes.map((n) => n.id));
  for (const e of g.edges) {
    assert.ok(ids.has(e.from) && ids.has(e.to), "edge references unknown node");
    assert.ok(e.length > 0, "edge length must be positive");
    assert.ok(e.lanes >= 1);
    assert.ok(e.speedLimit > 0);
  }
});

test("road graph: nodes merge across levels when coordinates coincide", () => {
  const g = build(3, 400);
  // With pure position jitter, some nodes must host multiple road classes.
  let multi = 0;
  for (const n of g.nodes) if (n.classes.length >= 2) multi++;
  assert.ok(multi > 0, "expected merged nodes with multiple road classes");
});

test("road graph: nearestNode finds the closest node", () => {
  const g = build(21, 400);
  const target = g.nodes[10];
  const found = g.nearestNode(target.x, target.y);
  assert.strictEqual(found.id, target.id);
});
