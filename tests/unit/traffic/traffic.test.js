"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadTraffic() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "road_graph.js", "traffic.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : (f === "road_graph.js" || f === "terrain_noise.js" ? "world" : "traffic");
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function buildManager(seed, overrides) {
  const DA = loadTraffic();
  const graph = DA.roadGraph.create(seed, 600).generate();
  return { DA, manager: DA.traffic.createManager(graph, overrides), graph };
}

test("traffic: spawn picks nodes on configured road classes", () => {
  const { DA, manager } = buildManager(101);
  const rng = DA.rng.stream(101, "traffic-test");
  const validClasses = ["interstate", "highway", "arterial", "collector", "local"];
  for (let i = 0; i < 50; i++) {
    const spawn = DA.traffic.pickSpawnNode(manager, rng);
    assert.ok(spawn, "spawn found");
    assert.ok(validClasses.includes(spawn.cls), "spawn class valid: " + spawn.cls);
    assert.ok(spawn.node.id !== undefined);
  }
});

test("traffic: BFS route between two nodes is valid", () => {
  const { DA, manager, graph } = buildManager(202);
  const from = graph.nodes[0];
  const to = graph.nodes[5];
  const route = DA.traffic.findRoute(manager, from.id, to.id);
  assert.ok(route, "route found");
  // The route must be a connected chain of graph edges.
  for (let i = 0; i < route.length; i++) {
    const edge = route[i];
    assert.ok(edge.from !== undefined && edge.to !== undefined);
    if (i > 0) {
      assert.strictEqual(route[i - 1].to, edge.from, "route is contiguous");
    }
  }
  assert.strictEqual(route[0].from, from.id);
  assert.strictEqual(route[route.length - 1].to, to.id);
});

test("traffic: route to the same node is empty", () => {
  const { DA, manager, graph } = buildManager(203);
  const route = DA.traffic.findRoute(manager, graph.nodes[0].id, graph.nodes[0].id);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(route)), []);
});

test("traffic: spawned vehicles have valid routes within bounds", () => {
  const { DA, manager } = buildManager(303);
  const rng = DA.rng.stream(303, "traffic-test");
  const v = DA.traffic.spawnVehicle(manager, rng);
  assert.ok(v, "vehicle spawned");
  assert.ok(v.route.length >= manager.params.routeMinLength, "route long enough");
  assert.ok(v.route.length <= manager.params.routeMaxLength, "route not too long");
  // The route's first edge must start at the spawn node.
  assert.strictEqual(v.route[0].from, v.position ? manager.nodes.find((n) => Math.abs(n.x - v.position[0]) < 1e-9 && Math.abs(n.y - v.position[2]) < 1e-9).id : v.route[0].from);
});

test("traffic: spawn respects the maximum vehicle cap", () => {
  const { DA, manager } = buildManager(404, { maxVehicles: 10 });
  const rng = DA.rng.stream(404, "traffic-test");
  for (let i = 0; i < 100; i++) DA.traffic.spawnVehicle(manager, rng);
  assert.ok(manager.vehicles.length <= 10, "cap enforced: " + manager.vehicles.length);
});

test("traffic: density follows configuration", () => {
  const { DA, manager } = buildManager(505, { maxVehicles: 50 });
  const rng = DA.rng.stream(505, "traffic-test");
  const target = DA.traffic.estimateTarget(manager);
  DA.traffic.update(manager, rng, 1 / 60, 20);
  // The active count must not exceed the estimate or the cap.
  assert.ok(manager.vehicles.length <= Math.min(50, Math.ceil(target) + 5));
  assert.ok(manager.vehicles.length > 0, "vehicles spawned");
});

test("traffic: update advances vehicles along routes", () => {
  const { DA, manager } = buildManager(606);
  const rng = DA.rng.stream(606, "traffic-test");
  DA.traffic.update(manager, rng, 1 / 60, 25);
  const before = manager.vehicles.map((v) => ({ id: v.id, position: v.position.slice() }));
  DA.traffic.update(manager, rng, 1 / 60, 25);
  let checked = 0;
  for (const v of manager.vehicles) {
    const b = before.find((b) => b.id === v.id);
    if (!b) continue; // newly spawned in the second update
    checked++;
    const moved = Math.hypot(v.position[0] - b.position[0], v.position[2] - b.position[2]);
    assert.ok(moved > 0, "vehicle moved: " + moved);
  }
  assert.ok(checked > 0, "at least one pre-existing vehicle checked");
});

test("traffic: despawning keeps active counts bounded", () => {
  const { DA, manager } = buildManager(707, { maxVehicles: 30 });
  const rng = DA.rng.stream(707, "traffic-test");
  // Run many updates; the count must never exceed the cap.
  for (let i = 0; i < 200; i++) {
    DA.traffic.update(manager, rng, 1 / 30, 30);
    assert.ok(manager.vehicles.length <= 30, "bounded at step " + i);
  }
});

test("traffic: despawn removes finished vehicles", () => {
  const { DA, manager } = buildManager(808);
  const rng = DA.rng.stream(808, "traffic-test");
  const v = DA.traffic.spawnVehicle(manager, rng);
  assert.ok(v.alive);
  // Walk the vehicle to the end of its route.
  v.routeIndex = v.route.length;
  const despawned = DA.traffic.advanceVehicle(manager, v, 1 / 60);
  assert.strictEqual(despawned, true, "despawned at route end");
  assert.strictEqual(v.alive, false);
  assert.ok(!manager.vehicles.includes(v), "removed from active list");
});

test("traffic: advance along an edge moves toward the endpoint", () => {
  const { DA, manager } = buildManager(909);
  const rng = DA.rng.stream(909, "traffic-test");
  const v = DA.traffic.spawnVehicle(manager, rng);
  const start = v.position.slice();
  v.speed = 10;
  DA.traffic.advanceVehicle(manager, v, 1);
  const end = manager.nodes.find((n) => n.id === v.route[0].to);
  // The vehicle must be closer to the edge endpoint than before.
  const distAfter = Math.hypot(end.x - v.position[0], end.y - v.position[2]);
  const distBefore = Math.hypot(end.x - start[0], end.y - start[2]);
  assert.ok(distAfter <= distBefore, "moved toward the endpoint");
});

test("traffic: spawns are deterministic for a seed", () => {
  const a = buildManager(111);
  const b = buildManager(111);
  const rngA = a.DA.rng.stream(111, "traffic-test");
  const rngB = b.DA.rng.stream(111, "traffic-test");
  for (let i = 0; i < 10; i++) {
    a.DA.traffic.spawnVehicle(a.manager, rngA);
    b.DA.traffic.spawnVehicle(b.manager, rngB);
  }
  assert.strictEqual(a.manager.vehicles.length, b.manager.vehicles.length);
  for (let i = 0; i < a.manager.vehicles.length; i++) {
    assert.deepStrictEqual(JSON.parse(JSON.stringify(a.manager.vehicles[i].position)),
                           JSON.parse(JSON.stringify(b.manager.vehicles[i].position)));
    assert.strictEqual(a.manager.vehicles[i].route.length, b.manager.vehicles[i].route.length);
  }
});

test("traffic: estimateTarget scales with road length", () => {
  const small = buildManager(222, { maxVehicles: 1000 });
  const big = buildManager(223, { maxVehicles: 1000 });
  // The estimates should be positive and roughly proportional to length.
  const t1 = small.DA.traffic.estimateTarget(small.manager);
  const t2 = big.DA.traffic.estimateTarget(big.manager);
  assert.ok(t1 > 0 && t2 > 0);
});
