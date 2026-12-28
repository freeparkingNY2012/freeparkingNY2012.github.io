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
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "road_graph.js", "intersections.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function buildLayer(seed) {
  const DA = loadModules();
  const graph = DA.roadGraph.create(seed, 600).generate();
  return { DA, graph, layer: DA.intersections.create(seed, graph).build() };
}

test("intersections: build is deterministic per seed", () => {
  const a = buildLayer(4242);
  const b = buildLayer(4242);
  assert.strictEqual(a.layer.intersections.length, b.layer.intersections.length);
  for (let i = 0; i < a.layer.intersections.length; i++) {
    assert.strictEqual(a.layer.intersections[i].nodeId, b.layer.intersections[i].nodeId);
    assert.strictEqual(a.layer.intersections[i].approaches.length, b.layer.intersections[i].approaches.length);
  }
});

test("intersections: only true junctions become intersections", () => {
  const { graph, layer } = buildLayer(8);
  for (const ix of layer.intersections) {
    const degree = graph.edgesOf(ix.nodeId).length;
    assert.ok(degree >= 2, "intersection at a non-junction");
  }
  // Every junction must have an intersection.
  const junctions = graph.nodes.filter((n) => graph.edgesOf(n.id).length >= 2).length;
  assert.strictEqual(layer.intersections.length, junctions);
});

test("intersections: control assignments are valid for their class", () => {
  const { layer } = buildLayer(17);
  for (const ix of layer.intersections) {
    for (const ap of ix.approaches) {
      const valid = ["none", "traffic_light", "stop", "yield"];
      assert.ok(valid.includes(ap.control), "invalid control: " + ap.control);
      if (ap.roadClass === "interstate" || ap.roadClass === "highway") {
        assert.strictEqual(ap.control, "none");
      }
      assert.ok(ap.lanes >= 1);
      assert.ok(ap.rank >= 1 && ap.rank <= 5);
    }
  }
});

test("intersections: approaches reference valid graph edges", () => {
  const { graph, layer } = buildLayer(3);
  const edgeIds = new Set();
  graph.edges.forEach((e, i) => edgeIds.add(i));
  // Map edge objects to identity via from/to/class for validation.
  const edgeKeys = new Set(graph.edges.map((e) => e.from + "-" + e.to + "-" + e.class));
  for (const ix of layer.intersections) {
    for (const ap of ix.approaches) {
      const e = ap.edgeId;
      assert.ok(edgeKeys.has(e.from + "-" + e.to + "-" + e.class), "approach references unknown edge");
      assert.ok(edgeIds.has(graph.edges.indexOf(e)), "approach edge not in graph");
      assert.strictEqual(ap.fromNode, ix.nodeId);
    }
  }
});

test("intersections: right-of-way respects control and class hierarchy", () => {
  const { layer } = buildLayer(6);
  const make = (control, rank) => ({ control, rank });
  assert.strictEqual(layer.rightOfWay(make("none", 1), make("stop", 5)), "a");
  assert.strictEqual(layer.rightOfWay(make("stop", 1), make("none", 5)), "b");
  assert.strictEqual(layer.rightOfWay(make("traffic_light", 1), make("traffic_light", 5)), "alternating");
  assert.strictEqual(layer.rightOfWay(make("stop", 5), make("yield", 1)), "a");
  assert.strictEqual(layer.rightOfWay(make("yield", 1), make("stop", 5)), "b");
  assert.strictEqual(layer.rightOfWay(make("yield", 3), make("yield", 1)), "a");
  assert.strictEqual(layer.rightOfWay(make("yield", 1), make("yield", 1)), "alternating");
});

test("intersections: of() lookups match the built set", () => {
  const { layer } = buildLayer(2);
  for (const ix of layer.intersections) {
    assert.strictEqual(layer.of(ix.nodeId), ix);
  }
  assert.strictEqual(layer.of(999999), undefined);
});
