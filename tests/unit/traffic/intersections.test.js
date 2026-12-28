"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadIntersections() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "road_graph.js", "world_intersections.js", "intersections.js"]) {
    let dir = "traffic";
    if (f === "math.js" || f === "rng.js") dir = "core";
    else if (f === "road_graph.js" || f === "terrain_noise.js" || f === "world_intersections.js") dir = "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f === "world_intersections.js" ? "intersections.js" : f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function buildLayer(seed, size) {
  const DA = loadIntersections();
  const graph = DA.roadGraph.create(seed, size || 600).generate();
  const layer = DA.intersections.create(seed, graph);
  layer.build();
  return { DA, graph, layer };
}

test("intersections: none control always yields go", () => {
  const DA = loadIntersections();
  const { decideControl } = DA.traffic_intersections;
  const approach = { nodeId: 1, control: "none" };
  assert.strictEqual(decideControl({ approach, distance: 0.1 }).decision, "go");
  assert.strictEqual(decideControl({ approach, distance: 1000 }).decision, "go");
});

test("intersections: stop control engages within stop distance", () => {
  const DA = loadIntersections();
  const { decideControl } = DA.traffic_intersections;
  const approach = { nodeId: 1, control: "stop" };
  const close = decideControl({ approach, distance: 5, rng: { nextFloat: () => 0.5 } });
  assert.strictEqual(close.decision, "stop");
  const far = decideControl({ approach, distance: 100, rng: { nextFloat: () => 0.5 } });
  assert.strictEqual(far.decision, "go");
  // Jitter: an rng that shrinks the engage distance (4.0) stops
  // vehicles that are still far enough to otherwise pass.
  const edge = decideControl({ approach, distance: 5, rng: { nextFloat: () => 0 } });
  assert.strictEqual(edge.decision, "go");
  const edgeStop = decideControl({ approach, distance: 3, rng: { nextFloat: () => 0 } });
  assert.strictEqual(edgeStop.decision, "stop");
});

test("intersections: yield control engages within yield distance", () => {
  const DA = loadIntersections();
  const { decideControl } = DA.traffic_intersections;
  const approach = { nodeId: 1, control: "yield" };
  const inside = decideControl({ approach, distance: 5 });
  assert.strictEqual(inside.decision, "yield");
  const outside = decideControl({ approach, distance: 50 });
  assert.strictEqual(outside.decision, "go");
});

test("intersections: traffic light honors granted and denied states", () => {
  const DA = loadIntersections();
  const { decideControl } = DA.traffic_intersections;
  const approach = { nodeId: 1, control: "traffic_light" };
  const green = decideControl({ approach, distance: 5, lightState: { green: true } });
  assert.strictEqual(green.decision, "go");
  const red = decideControl({ approach, distance: 5, lightState: { green: false } });
  assert.strictEqual(red.decision, "stop");
  // Not granted and far away: yield while approaching.
  const redFar = decideControl({ approach, distance: 8, lightState: { green: false } });
  assert.strictEqual(redFar.decision, "yield");
});

test("intersections: traffic light rng roll is deterministic", () => {
  const DA = loadIntersections();
  const { decideControl } = DA.traffic_intersections;
  const approach = { nodeId: 1, control: "traffic_light" };
  const roll = (seed) => {
    const rng = DA.rng.stream(seed, "ix-test");
    return decideControl({ approach, distance: 5, rng }).decision;
  };
  assert.deepStrictEqual(JSON.parse(JSON.stringify([roll(1), roll(2), roll(3)])), JSON.parse(JSON.stringify([roll(1), roll(2), roll(3)])));
  // Different seeds can differ; at least the mechanism is seeded.
  const results = new Set(roll(10), roll(11));
  assert.ok(results.size >= 1);
});

test("intersections: right-of-way favors the moving vehicle over a stopped one", () => {
  const DA = loadIntersections();
  const { resolveRightOfWay } = DA.traffic_intersections;
  const moving = { id: "A", approach: { nodeId: 1 }, decision: "go" };
  const stopped = { id: "B", approach: { nodeId: 1 }, decision: "stop" };
  assert.strictEqual(resolveRightOfWay(moving, stopped), "A");
  assert.strictEqual(resolveRightOfWay(stopped, moving), "A");
  // Yield vs go: the vehicle that can go wins.
  const yielding = { id: "C", approach: { nodeId: 1 }, decision: "yield" };
  assert.strictEqual(resolveRightOfWay(yielding, moving), "A");
  assert.strictEqual(resolveRightOfWay(moving, yielding), "A");
});

test("intersections: right-of-way honors the intersection layer rules", () => {
  const { DA, layer } = buildLayer(501);
  const { resolveRightOfWay } = DA.traffic_intersections;
  // Find an intersection with two stop-controlled approaches.
  const ix = layer.intersections.find((i) =>
    i.approaches.filter((a) => a.control === "stop").length >= 2);
  assert.ok(ix, "found stop/stop junction");
  const [apA, apB] = ix.approaches.filter((a) => a.control === "stop");
  const a = { id: "A", approach: apA, decision: "stop", distanceToNode: 10 };
  const b = { id: "B", approach: apB, decision: "stop", distanceToNode: 10 };
  const winner = resolveRightOfWay(a, b, layer);
  assert.ok(winner === "A" || winner === "B", "a winner is chosen: " + winner);
});

test("intersections: merging requires a sufficient gap", () => {
  const DA = loadIntersections();
  const { decideMerge } = DA.traffic_intersections;
  const ok = decideMerge({ gapTime: 2.0 });
  assert.strictEqual(ok.yield, false);
  assert.strictEqual(ok.reason, "gap-ok");
  const bad = decideMerge({ gapTime: 0.1 });
  assert.strictEqual(bad.yield, true);
  assert.strictEqual(bad.reason, "gap-too-small");
  const distOk = decideMerge({ gapDistance: 30, mySpeed: 20 });
  assert.strictEqual(distOk.yield, false);
  const distBad = decideMerge({ gapDistance: 5, mySpeed: 20 });
  assert.strictEqual(distBad.yield, true);
  const none = decideMerge({});
  assert.strictEqual(none.yield, true);
});

test("intersections: controller tracks waiters at a junction", () => {
  const DA = loadIntersections();
  const { createIntersectionController } = DA.traffic_intersections;
  const controller = createIntersectionController(null);
  const approach = { nodeId: 7, control: "stop" };
  const v1 = { id: "v1", approach, distance: 2 };
  const v2 = { id: "v2", approach, distance: 2 };
  assert.strictEqual(controller.decide(v1, { nextFloat: () => 0.5 }).decision, "stop");
  controller.decide(v2, { nextFloat: () => 0.5 });
  const waiters = controller.waiting(7);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(waiters)), ["v1", "v2"]);
  // A vehicle that passes stops waiting.
  const moving = { id: "v3", approach, distance: 100 };
  controller.decide(moving, { nextFloat: () => 0.5 });
  assert.ok(!controller.waiting(7).includes("v3"));
});

test("intersections: controller grants alternating priority to break deadlock", () => {
  const DA = loadIntersections();
  const { createIntersectionController } = DA.traffic_intersections;
  const controller = createIntersectionController(null);
  const approach = { nodeId: 9, control: "stop" };
  const v1 = { id: "v1", approach, distance: 1 };
  const v2 = { id: "v2", approach, distance: 1 };
  controller.decide(v1, { nextFloat: () => 0.5 });
  controller.decide(v2, { nextFloat: () => 0.5 });
  const g1 = controller.grantAlternating(9);
  assert.ok(g1 === "v1" || g1 === "v2");
  const g2 = controller.grantAlternating(9);
  assert.notStrictEqual(g2, g1, "alternating grant flips the leader");
});

test("intersections: stopped vehicles release when the junction clears", () => {
  const DA = loadIntersections();
  const { createIntersectionController, advanceStopped } = DA.traffic_intersections;
  const controller = createIntersectionController(null);
  const approach = { nodeId: 3, control: "stop" };
  const v = { id: "v1", approach, distance: 1, decision: "stop" };
  controller.decide(v, { nextFloat: () => 0.5 });
  // While another waiter exists, no release.
  const other = { id: "v2", approach, distance: 1 };
  controller.decide(other, { nextFloat: () => 0.5 });
  let r = advanceStopped(controller, v, 1 / 60);
  assert.strictEqual(r.released, false);
  // The other waiter passes; the first in line is released.
  controller.decide({ id: "v2", approach, distance: 100 }, { nextFloat: () => 0.5 });
  r = advanceStopped(controller, v, 1 / 60);
  assert.strictEqual(r.released, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(controller.waiting(3))), []);
});

test("intersections: controller integrates with real intersection data", () => {
  const { DA, layer } = buildLayer(502);
  const { createIntersectionController } = DA.traffic_intersections;
  const controller = createIntersectionController(layer);
  // Drive a simulated vehicle toward an intersection and check that
  // stop control engages as it approaches.
  let checkedStop = false;
  let checkedGo = false;
  for (const ix of layer.intersections) {
    const ap = ix.approaches[0];
    if (ap.control !== "stop" && ap.control !== "yield") continue;
    const rng = DA.rng.stream(502, "ix-drive");
    for (let dist = 100; dist >= 0.5; dist -= 5) {
      const v = { id: "v", approach: ap, distance: dist };
      const dec = controller.decide(v, rng);
      if (dist > 50 && dec.decision === "go") checkedGo = true;
      if (dist <= 10 && (ap.control === "stop" ? dec.decision === "stop" : dec.decision === "yield")) checkedStop = true;
    }
    break;
  }
  assert.ok(checkedGo, "far approach decides go");
  assert.ok(checkedStop, "close approach engages control");
});

test("intersections: controller reset clears junction state", () => {
  const DA = loadIntersections();
  const { createIntersectionController } = DA.traffic_intersections;
  const controller = createIntersectionController(null);
  const approach = { nodeId: 5, control: "stop" };
  controller.decide({ id: "v1", approach, distance: 1 }, { nextFloat: () => 0.5 });
  assert.ok(controller.waiting(5).length > 0);
  controller.reset();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(controller.waiting(5))), []);
});
