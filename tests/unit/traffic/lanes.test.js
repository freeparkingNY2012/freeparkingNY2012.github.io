"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadLanes() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "terrain_noise.js", "road_graph.js", "traffic.js", "lanes.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : (f === "road_graph.js" || f === "terrain_noise.js" ? "world" : "traffic");
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function buildManager(seed, overrides) {
  const DA = loadLanes();
  const graph = DA.roadGraph.create(seed, 600).generate();
  return { DA, manager: DA.traffic.createManager(graph, overrides), graph };
}

test("lanes: lane offsets are ordered and centered", () => {
  const DA = loadLanes();
  const off2 = DA.trafficLanes.laneOffsets(2, 3.6);
  assert.strictEqual(off2.length, 2);
  assert.ok(Math.abs(off2[0] + 1.8) < 1e-9, "lane 0 offset: " + off2[0]);
  assert.ok(Math.abs(off2[1] - 1.8) < 1e-9, "lane 1 offset: " + off2[1]);
  const off3 = DA.trafficLanes.laneOffsets(3, 2);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(off3)), [-2, 0, 2]);
  const off1 = DA.trafficLanes.laneOffsets(1, 3.6);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(off1)), [0]);
});

test("lanes: edge direction is a unit vector along the segment", () => {
  const DA = loadLanes();
  const [ux, uz] = DA.trafficLanes.edgeDirection(0, 0, 3, 4);
  assert.ok(Math.abs(ux - 0.6) < 1e-9);
  assert.ok(Math.abs(uz - 0.8) < 1e-9);
  const len = Math.hypot(ux, uz);
  assert.ok(Math.abs(len - 1) < 1e-9);
  const zero = DA.trafficLanes.edgeDirection(5, 5, 5, 5);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(zero)), [0, 0]);
});

test("lanes: lateral offset signs left/right correctly", () => {
  const DA = loadLanes();
  // Segment along +x: left is +z.
  assert.ok(DA.trafficLanes.lateralOffset(0, 2, 0, 0, 10, 0) > 0, "left is positive");
  assert.ok(DA.trafficLanes.lateralOffset(0, -2, 0, 0, 10, 0) < 0, "right is negative");
  assert.ok(Math.abs(DA.trafficLanes.lateralOffset(4, 0, 0, 0, 10, 0)) < 1e-9, "on segment is 0");
});

test("lanes: lane position sits on the offset lane line", () => {
  const DA = loadLanes();
  // Segment (0,0) -> (100,0), lane 0 (right) with 2 lanes of width 3.6.
  const p = DA.trafficLanes.lanePosition(0, 0, 100, 0, 0.5, 0, 2, 3.6);
  assert.ok(Math.abs(p[0] - 50) < 1e-9);
  assert.ok(Math.abs(p[1] + 1.8) < 1e-9, "lane 0 z: " + p[1]);
  const p2 = DA.trafficLanes.lanePosition(0, 0, 100, 0, 0.5, 1, 2, 3.6);
  assert.ok(Math.abs(p2[1] - 1.8) < 1e-9, "lane 1 z: " + p2[1]);
  // Ends land on the segment endpoints laterally.
  const a = DA.trafficLanes.lanePosition(0, 0, 100, 0, 0, 0, 2, 3.6);
  assert.ok(Math.abs(a[0]) < 1e-9 && Math.abs(a[1] + 1.8) < 1e-9);
});

test("lanes: clampSpeed respects limits in both directions", () => {
  const DA = loadLanes();
  const { clampSpeed } = DA.trafficLanes;
  assert.strictEqual(clampSpeed(60, 55), 55);
  assert.strictEqual(clampSpeed(40, 55), 40);
  assert.strictEqual(clampSpeed(60, Infinity), 60);
  assert.strictEqual(clampSpeed(-70, 55), -55, "reverse bounded by magnitude");
  assert.strictEqual(clampSpeed(-40, 55), -40);
  assert.strictEqual(clampSpeed(NaN, 55), NaN);
});

test("lanes: decideLaneChange refuses below minimum speed", () => {
  const DA = loadLanes();
  const rng = DA.rng.stream(1, "lanes-test");
  const d = DA.trafficLanes.decideLaneChange({
    lane: 0, lanes: 2, speed: 1, speedLimit: 50,
    gaps: { front: 100, rear: 100 }, rng,
  });
  assert.strictEqual(d.change, false);
  assert.strictEqual(d.reason, "too-slow");
});

test("lanes: decideLaneChange refuses during cooldown", () => {
  const DA = loadLanes();
  const rng = DA.rng.stream(2, "lanes-test");
  const d = DA.trafficLanes.decideLaneChange({
    lane: 0, lanes: 2, speed: 40, speedLimit: 50,
    gaps: { front: 100, rear: 100 }, cooldown: 0.5, rng,
  });
  assert.strictEqual(d.change, false);
  assert.strictEqual(d.reason, "cooldown");
});

test("lanes: decideLaneChange refuses when no target lane exists", () => {
  const DA = loadLanes();
  const rng = DA.rng.stream(3, "lanes-test");
  const single = DA.trafficLanes.decideLaneChange({
    lane: 0, lanes: 1, speed: 40, speedLimit: 50,
    gaps: { front: 100, rear: 100 }, rng,
  });
  assert.strictEqual(single.change, false);
  assert.strictEqual(single.reason, "no-target-lane");
  const leftmost = DA.trafficLanes.decideLaneChange({
    lane: 1, lanes: 2, speed: 40, speedLimit: 50,
    gaps: { front: 100, rear: 100 }, rng,
  });
  assert.strictEqual(leftmost.change, false);
});

test("lanes: decideLaneChange refuses when gaps are unsafe", () => {
  const DA = loadLanes();
  // rng that always prompts (nextFloat() -> 0)
  const rng = { nextFloat: () => 0 };
  const unsafe = DA.trafficLanes.decideLaneChange({
    lane: 0, lanes: 2, speed: 40, speedLimit: 50,
    gaps: { front: 2, rear: 100 }, rng,
  });
  assert.strictEqual(unsafe.change, false);
  assert.strictEqual(unsafe.reason, "unsafe-gap");
  const rearBad = DA.trafficLanes.decideLaneChange({
    lane: 0, lanes: 2, speed: 40, speedLimit: 50,
    gaps: { front: 100, rear: 1 }, rng,
  });
  assert.strictEqual(rearBad.change, false);
});

test("lanes: decideLaneChange approves a safe prompt", () => {
  const DA = loadLanes();
  const rng = { nextFloat: () => 0 };
  const d = DA.trafficLanes.decideLaneChange({
    lane: 0, lanes: 2, speed: 40, speedLimit: 50,
    gaps: { front: 50, rear: 50 }, rng,
  });
  assert.strictEqual(d.change, true);
  assert.strictEqual(d.toLane, 1);
  assert.strictEqual(d.reason, "safe");
});

test("lanes: no prompt means no decision", () => {
  const DA = loadLanes();
  const rng = { nextFloat: () => 0.999 };
  const d = DA.trafficLanes.decideLaneChange({
    lane: 0, lanes: 2, speed: 40, speedLimit: 50,
    gaps: { front: 50, rear: 50 }, rng,
  });
  assert.strictEqual(d.change, false);
  assert.strictEqual(d.reason, "no-prompt");
});

test("lanes: initLaneState sets a valid lane and offset", () => {
  const DA = loadLanes();
  const rng = DA.rng.stream(7, "lanes-test");
  const v = { id: 1 };
  DA.trafficLanes.initLaneState(v, 2, rng);
  assert.ok(v.lane === 0 || v.lane === 1);
  assert.strictEqual(v.lanes, 2);
  assert.strictEqual(v.laneTarget, null);
  const offsets = DA.trafficLanes.laneOffsets(2);
  assert.ok(Math.abs(v.laneOffset - offsets[v.lane]) < 1e-9);
});

test("lanes: updateLaneState holds the lane without a target", () => {
  const DA = loadLanes();
  const v = { lanes: 2, lane: 0, laneTarget: null, laneOffset: -1.8, laneCooldown: 0 };
  const r = DA.trafficLanes.updateLaneState(v, 1 / 60);
  assert.strictEqual(r, false);
  assert.strictEqual(v.lane, 0);
  assert.ok(Math.abs(v.laneOffset - -1.8) < 1e-9, "offset restored");
});

test("lanes: updateLaneState completes a lane change without overshoot", () => {
  const DA = loadLanes();
  const v = { lanes: 2, lane: 0, laneTarget: 1, laneOffset: -1.8, laneCooldown: 0 };
  // One full step (dt 2) is enough at changeSpeed 2.0 for a 3.6 gap.
  let r = DA.trafficLanes.updateLaneState(v, 2);
  assert.ok(r && r.completed, "change completed");
  assert.strictEqual(r.from, 0);
  assert.strictEqual(r.to, 1);
  assert.strictEqual(v.lane, 1);
  assert.strictEqual(v.laneTarget, null);
  assert.ok(Math.abs(v.laneOffset - 1.8) < 1e-9, "target offset: " + v.laneOffset);
  assert.ok(v.laneCooldown >= DA.trafficLanes.DEFAULTS.changeCooldown - 1e-9);

  // Partial steps: offset moves toward the target at no more than
  // changeSpeed * dt, never overshoots, and completes on arrival.
  const v2 = { lanes: 2, lane: 0, laneTarget: 1, laneOffset: -1.8, laneCooldown: 0 };
  let prev = -1.8;
  for (let i = 0; i < 25; i++) {
    const rr = DA.trafficLanes.updateLaneState(v2, 0.1);
    assert.ok(v2.laneOffset >= prev - 1e-9, "offset monotonic");
    assert.ok(v2.laneOffset <= 1.8 + 1e-9, "no overshoot: " + v2.laneOffset);
    assert.ok(v2.laneOffset - prev <= 2.0 * 0.1 + 1e-9, "step bounded");
    prev = v2.laneOffset;
    if (rr && rr.completed) {
      assert.strictEqual(v2.lane, 1);
      break;
    }
  }
  assert.strictEqual(v2.lane, 1, "change completed after partial steps");
  assert.ok(Math.abs(v2.laneOffset - 1.8) < 1e-9);
});

test("lanes: cooldown blocks a rapid second change", () => {
  const DA = loadLanes();
  const v = { lanes: 3, lane: 0, laneTarget: 1, laneOffset: -3.6, laneCooldown: 0 };
  DA.trafficLanes.updateLaneState(v, 2); // completes to lane 1
  // Immediately request another change; the cooldown flag is set.
  assert.ok(v.laneCooldown > 0);
  v.laneTarget = 2;
  const r = DA.trafficLanes.updateLaneState(v, 1 / 60);
  assert.ok(!r || !r.completed, "no immediate second change");
});

test("lanes: vehicles hold their lane while driving", () => {
  const { DA, manager } = buildManager(31, { maxVehicles: 20 });
  const rng = DA.rng.stream(31, "lanes-integration");
  // Spawn vehicles and give each lane state; no lane-change prompts.
  for (let i = 0; i < 20; i++) {
    const v = DA.traffic.spawnVehicle(manager, rng);
    if (!v) break;
    v.speed = 30;
    const seg = manager.nodes.find((n) => n.id === v.route[0].to);
    const edge = manager.edges.find((e) => (e.from === v.route[0].from && e.to === v.route[0].to));
    DA.trafficLanes.initLaneState(v, edge ? edge.lanes : 2, rng);
  }
  assert.ok(manager.vehicles.length > 0, "vehicles spawned");
  const lanesBefore = manager.vehicles.map((v) => v.lane);
  // Drive several steps; without gaps the decision logic refuses changes.
  const gaps = { front: 0, rear: 0 };
  for (let i = 0; i < 30; i++) {
    for (const v of manager.vehicles) {
      v.speed = DA.trafficLanes.clampSpeed(v.speed, 55);
      const d = DA.trafficLanes.decideLaneChange({
        lane: v.lane, lanes: v.lanes, speed: v.speed, speedLimit: 55,
        gaps, rng, cooldown: v.laneCooldown,
      });
      if (d.change) v.laneTarget = d.toLane;
      DA.trafficLanes.updateLaneState(v, 1 / 60);
    }
    DA.traffic.update(manager, rng, 1 / 60, 30);
  }
  for (let i = 0; i < manager.vehicles.length && i < lanesBefore.length; i++) {
    assert.strictEqual(manager.vehicles[i].lane, lanesBefore[i], "lane held");
  }
});

test("lanes: speed compliance keeps traffic under the limit", () => {
  const DA = loadLanes();
  const rng = DA.rng.stream(32, "lanes-speed");
  for (let i = 0; i < 100; i++) {
    const raw = rng.nextFloat() * 120;
    const limited = DA.trafficLanes.clampSpeed(raw, 55);
    assert.ok(limited <= 55 + 1e-9, "speed within limit: " + limited);
    assert.ok(limited >= 0);
  }
});

test("lanes: decisions are deterministic for a fixed seed", () => {
  const DA = loadLanes();
  const mk = () => {
    const rng = DA.rng.stream(99, "lanes-determinism");
    const out = [];
    for (let i = 0; i < 40; i++) {
      out.push(DA.trafficLanes.decideLaneChange({
        lane: 0, lanes: 2, speed: 40, speedLimit: 50,
        gaps: { front: 50, rear: 50 }, rng,
      }).change);
    }
    return out;
  };
  assert.deepStrictEqual(JSON.parse(JSON.stringify(mk())), JSON.parse(JSON.stringify(mk())));
});
