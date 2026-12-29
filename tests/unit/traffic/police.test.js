"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadPolice() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "road_graph.js", "traffic.js", "lanes.js", "police.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : (f === "road_graph.js" || f === "terrain_noise.js" ? "world" : "traffic");
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function buildPolice(seed, overrides) {
  const DA = loadPolice();
  const graph = DA.roadGraph.create(seed, 600).generate();
  const manager = DA.traffic.createManager(graph);
  const police = DA.traffic_police.createPolice(manager, overrides);
  return { DA, manager, police, graph };
}

test("police: createPolice initializes an empty fleet", () => {
  const { DA, police } = buildPolice(401);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(police.vehicles)), []);
  assert.strictEqual(police.params.maxPolice, 8);
  assert.strictEqual(police._timer, 0);
});

test("police: spawn produces traffic-like vehicles on the graph", () => {
  const { DA, manager, police } = buildPolice(402);
  const rng = DA.rng.stream(402, "police-test");
  const v = DA.traffic_police.spawnPolice(police, manager, rng);
  assert.ok(v, "police spawned");
  assert.strictEqual(v.police, true);
  assert.ok(v.id >= 1);
  assert.ok(v.route.length >= 2, "route has edges: " + v.route.length);
  assert.ok(v.speed > 0, "speed set");
  // Vehicle starts at a graph node position.
  const node = manager.nodes.find((n) => n.id === v.route[0].from);
  assert.ok(node, "start node exists");
  assert.ok(Math.abs(v.position[0] - node.x) < 1e-9);
  assert.ok(Math.abs(v.position[2] - node.y) < 1e-9);
  // Heading along the first route edge.
  const toNode = manager.nodes.find((n) => n.id === v.route[0].to);
  const expected = Math.atan2(toNode.y - node.y, -(toNode.x - node.x));
  assert.ok(Math.abs(v.heading - expected) < 1e-9, "heading aligned");
});

test("police: patrol routes are contiguous graph edges", () => {
  const { DA, manager, police } = buildPolice(403);
  const rng = DA.rng.stream(403, "police-test");
  for (let i = 0; i < 20; i++) {
    const v = DA.traffic_police.spawnPolice(police, manager, rng);
    if (!v) continue;
    for (let j = 1; j < v.route.length; j++) {
      assert.strictEqual(v.route[j - 1].to, v.route[j].from, "contiguous at " + j);
    }
    // Each edge must exist in the graph (in either direction).
    for (const e of v.route) {
      const exists = manager.edges.some((ge) =>
        (ge.from === e.from && ge.to === e.to) || (ge.from === e.to && ge.to === e.from));
      assert.ok(exists, "edge in graph");
    }
  }
  assert.ok(police.vehicles.length > 0, "police spawned");
});

test("police: spawn respects the maxPolice cap", () => {
  const { DA, manager, police } = buildPolice(404, { maxPolice: 3 });
  const rng = DA.rng.stream(404, "police-test");
  let spawned = 0;
  for (let i = 0; i < 20; i++) {
    const v = DA.traffic_police.spawnPolice(police, manager, rng);
    if (v) spawned++;
  }
  assert.ok(spawned <= 3, "cap respected: " + spawned);
  assert.strictEqual(police.vehicles.length, 3);
});

test("police: advancePatrol moves vehicles within speed limits", () => {
  const { DA, manager, police } = buildPolice(405);
  const rng = DA.rng.stream(405, "police-test");
  const v = DA.traffic_police.spawnPolice(police, manager, rng);
  assert.ok(v);
  const before = v.position.slice();
  DA.traffic_police.advancePatrol(police, v, manager, 1 / 60);
  const moved = Math.hypot(v.position[0] - before[0], v.position[2] - before[2]);
  assert.ok(moved > 0, "police moved: " + moved);
  // Speed never exceeds the patrol cap.
  assert.ok(v.speed <= police.params.policeSpeedLimit + 1e-9);
  assert.ok(v.patrolTime > 0, "patrol time accumulated");
});

test("police: advancePatrol stops at the route end", () => {
  const { DA, manager, police } = buildPolice(406);
  const rng = DA.rng.stream(406, "police-test");
  const v = DA.traffic_police.spawnPolice(police, manager, rng);
  assert.ok(v);
  // Drive until the route is exhausted; must return true exactly there.
  let exhausted = false;
  for (let i = 0; i < 20000; i++) {
    const r = DA.traffic_police.advancePatrol(police, v, manager, 1 / 60);
    if (r) {
      exhausted = true;
      break;
    }
  }
  assert.ok(exhausted, "patrol route exhausted");
  assert.strictEqual(v.routeIndex, v.route.length);
});

test("police: update spawns on interval and reroutes exhausted patrols", () => {
  const { DA, manager, police } = buildPolice(407, { maxPolice: 4, patrolSpawnInterval: 0 });
  const rng = DA.rng.stream(407, "police-test");
  // First update: spawns up to the cap immediately (interval 0).
  const r1 = DA.traffic_police.update(police, manager, rng, 1 / 60, DA.trafficLanes);
  assert.strictEqual(r1.active, 4);
  assert.strictEqual(police.vehicles.length, 4);
  // All vehicles carry patrol + lane state.
  for (const v of police.vehicles) {
    assert.strictEqual(v.police, true);
    assert.ok(v.lanes >= 1);
  }
  // Run long enough for routes to exhaust; re-routes must keep the
  // fleet at the cap with fresh routes.
  for (let i = 0; i < 2000; i++) {
    DA.traffic_police.update(police, manager, rng, 1 / 30, DA.trafficLanes);
  }
  assert.strictEqual(police.vehicles.length, 4, "fleet maintained");
  for (const v of police.vehicles) {
    assert.ok(v.route.length >= 2, "re-routed with a route");
    assert.ok(Number.isFinite(v.position[0]) && Number.isFinite(v.position[2]));
  }
});

test("police: update honors the spawn interval", () => {
  const { DA, manager, police } = buildPolice(408, { maxPolice: 8, patrolSpawnInterval: 10 });
  const rng = DA.rng.stream(408, "police-test");
  DA.traffic_police.update(police, manager, rng, 1 / 60, DA.trafficLanes);
  assert.strictEqual(police.vehicles.length, 1, "one spawn at t=0");
  // 9 seconds of updates: still one vehicle (timer not elapsed).
  for (let i = 0; i < 9 * 60; i++) {
    DA.traffic_police.update(police, manager, rng, 1 / 60, DA.trafficLanes);
  }
  assert.strictEqual(police.vehicles.length, 1, "timer not elapsed");
  // Crossing the 10s mark spawns the next.
  for (let i = 0; i < 2 * 60; i++) {
    DA.traffic_police.update(police, manager, rng, 1 / 60, DA.trafficLanes);
  }
  assert.strictEqual(police.vehicles.length, 2, "spawned after interval");
});

test("police: driving respects road speed limits during patrol", () => {
  const { DA, manager, police } = buildPolice(409);
  const rng = DA.rng.stream(409, "police-test");
  const v = DA.traffic_police.spawnPolice(police, manager, rng);
  assert.ok(v);
  // Push the speed above the patrol cap; advance must clamp it.
  v.speed = 200;
  DA.traffic_police.advancePatrol(police, v, manager, 1 / 60);
  assert.ok(v.speed <= police.params.policeSpeedLimit + 1e-9, "speed clamped: " + v.speed);
  // A low limit edge (local, 35) caps the patrol speed further.
  const localEdge = { from: v.route[0].from, to: v.route[0].to, speedLimit: 35 };
  const p2 = { params: { policeSpeedLimit: 75 } };
  v.speed = 60;
  const seg0 = v.route[v.routeIndex];
  v.route[v.routeIndex] = Object.assign({}, seg0, { speedLimit: 35 });
  DA.traffic_police.advancePatrol(p2, v, manager, 1 / 60);
  assert.ok(v.speed <= 35 + 1e-9, "local limit respected: " + v.speed);
  v.route[v.routeIndex] = seg0;
});

test("police: patrols are deterministic for a fixed seed", () => {
  const mk = () => {
    const { DA, manager, police } = buildPolice(410);
    const rng = DA.rng.stream(410, "police-test");
    const v = DA.traffic_police.spawnPolice(police, manager, rng);
    return JSON.stringify({
      route: v.route.map((e) => e.to),
      start: [v.position[0], v.position[2]],
    });
  };
  assert.deepStrictEqual(mk(), mk());
});

test("police: reroute keeps vehicles on the graph", () => {
  const { DA, manager, police } = buildPolice(411);
  const rng = DA.rng.stream(411, "police-test");
  const v = DA.traffic_police.spawnPolice(police, manager, rng);
  assert.ok(v);
  // Exhaust the route, then re-route.
  for (let i = 0; i < 20000; i++) {
    if (DA.traffic_police.advancePatrol(police, v, manager, 1 / 60)) break;
  }
  DA.traffic_police.reroute(police, v, manager, rng);
  assert.ok(v.route.length >= 2, "new route assigned");
  assert.strictEqual(v.routeIndex, 0);
  // The new route is contiguous and on-graph.
  for (let j = 1; j < v.route.length; j++) {
    assert.strictEqual(v.route[j - 1].to, v.route[j].from);
  }
});
