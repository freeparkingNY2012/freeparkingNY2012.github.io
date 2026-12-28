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
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "terrain.js", "terrain_class.js", "road_graph.js", "interchanges.js"]) {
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
  const graph = DA.roadGraph.create(seed, 700).generate();
  const layer = DA.interchanges.create(seed, graph, terrain, classifier).build();
  return { DA, graph, layer, terrain, classifier };
}

test("interchanges: build is deterministic per seed", () => {
  const a = build(31337);
  const b = build(31337);
  assert.strictEqual(a.layer.interchanges.length, b.layer.interchanges.length);
  for (let i = 0; i < a.layer.interchanges.length; i++) {
    assert.strictEqual(a.layer.interchanges[i].nodeId, b.layer.interchanges[i].nodeId);
    assert.strictEqual(a.layer.interchanges[i].type, b.layer.interchanges[i].type);
    assert.strictEqual(a.layer.interchanges[i].ramps.length, b.layer.interchanges[i].ramps.length);
  }
  assert.strictEqual(a.layer.bridges.length, b.layer.bridges.length);
  assert.strictEqual(a.layer.tunnels.length, b.layer.tunnels.length);
});

test("interchanges: placed only at major junctions with valid ramps", () => {
  const { graph, layer } = build(77);
  for (const ix of layer.interchanges) {
    const incident = graph.edgesOf(ix.nodeId);
    const major = incident.filter((e) => e.class === "interstate" || e.class === "highway");
    assert.ok(major.length >= 2, "interchange at a junction without two major roads");
    assert.ok(["diamond", "cloverleaf", "trumpet", "parclo"].includes(ix.type));
    for (const ramp of ix.ramps) {
      assert.strictEqual(ramp.class, "ramp");
      assert.strictEqual(ramp.lanes, 1);
      assert.ok(ramp.elevationOffset >= 0);
      assert.ok(major.includes(ramp.fromEdge) && major.includes(ramp.toEdge));
    }
  }
});

test("interchanges: bridges are flagged on water-crossing segments", () => {
  const { graph, layer, classifier } = build(101);
  for (const br of layer.bridges) {
    const a = graph.nodes[br.edge.from], b = graph.nodes[br.edge.to];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    assert.strictEqual(classifier.classify(mx, my).name, "water");
  }
});

test("interchanges: tunnels are flagged on high rock segments", () => {
  const { graph, layer, classifier } = build(202);
  for (const tn of layer.tunnels) {
    const a = graph.nodes[tn.edge.from], b = graph.nodes[tn.edge.to];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const c = classifier.classify(mx, my);
    assert.strictEqual(c.name, "rock");
    assert.ok(c.elevation > 170);
  }
});

test("interchanges: segmentElevation adds bridge clearance", () => {
  const { graph, layer, terrain } = build(555);
  for (const br of layer.bridges) {
    const base = terrain.heightAt((graph.nodes[br.edge.from].x + graph.nodes[br.edge.to].x) / 2,
                                 (graph.nodes[br.edge.from].y + graph.nodes[br.edge.to].y) / 2);
    assert.ok(Math.abs(layer.segmentElevation(br.edge) - (base + br.elevationOffset)) < 1e-6);
  }
});

test("interchanges: works without terrain context (flags skipped)", () => {
  const DA = loadModules();
  const graph = DA.roadGraph.create(9, 400).generate();
  const layer = DA.interchanges.create(9, graph, null, null).build();
  assert.strictEqual(layer.bridges.length, 0);
  assert.strictEqual(layer.tunnels.length, 0);
  assert.strictEqual(layer.segmentElevation(graph.edges[0]), 0);
});
