"use strict";
// Integration: fixed-timestep simulation loop (task 4.2.1.1).
// The sim integrates all vehicle subsystems; the tests verify
// determinism, stability, road-following, and frame-rate consistency.
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const VEHICLE_FILES = [
  "math.js", "rng.js", "state.js", "mass.js", "tires.js", "suspension.js",
  "steering.js", "engine.js", "drivetrain.js", "brakes.js", "aero.js",
  "collision.js", "thermal.js", "sim.js",
];

function loadSim() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of VEHICLE_FILES) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "vehicle";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

function build(seed) {
  const DA = loadSim();
  return DA.vehicleSim.createSim({
    timestep: 1 / 120,
    vehicleParams: { mass: 1500, wheelbase: 2.7, tireRadius: 0.34 },
  });
}

test("sim: advances deterministically at the fixed rate", () => {
  const a = build();
  const b = build();
  const input = { throttle: 0.6, steer: 0.0, brake: 0 };
  for (let i = 0; i < 120; i++) {
    DA_step(a, input);
    DA_step(b, input);
  }
  assert.strictEqual(a.stepCount, 120);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.state.position)), JSON.parse(JSON.stringify(b.state.position)));
  assert.ok(Math.abs(a.simTime - 1.0) < 1e-9, "120 steps at 1/120 s = 1 s");
});

function DA_step(sim, input) {
  // Local helper bound to the module instance used by the test.
  return simModule.step(sim, input);
}

let simModule = null;

test.before(() => {
  simModule = loadSim().vehicleSim;
});

test("sim: vehicle moves forward under throttle", () => {
  const sim = build();
  for (let i = 0; i < 360; i++) {
    simModule.step(sim, { throttle: 0.8, steer: 0, brake: 0 });
  }
  // Forward is -z; the vehicle must have moved.
  assert.ok(sim.state.position[2] < 0, "moved forward: z=" + sim.state.position[2]);
  assert.ok(sim.state.speed > 0, "speed positive: " + sim.state.speed);
});

test("sim: vehicle stays on the road under gentle steering", () => {
  const sim = build();
  // Constant gentle steering: the vehicle turns but stays stable.
  for (let i = 0; i < 1200; i++) {
    simModule.step(sim, { throttle: 0.5, steer: 0.15, brake: 0 });
    assert.ok(Number.isFinite(sim.state.position[0]) && Number.isFinite(sim.state.position[2]));
  }
  // The path must curve: heading must have changed.
  assert.ok(Math.abs(sim.state.heading) > 0.01, "heading changed under steering: " + sim.state.heading);
  // Speed must remain bounded (no runaway).
  assert.ok(sim.state.speed < 100, "speed bounded: " + sim.state.speed);
});

test("sim: braking decelerates the vehicle", () => {
  const sim = build();
  // Accelerate first.
  for (let i = 0; i < 600; i++) simModule.step(sim, { throttle: 0.9, steer: 0, brake: 0 });
  const speedBefore = sim.state.speed;
  assert.ok(speedBefore > 0);
  // Brake hard.
  for (let i = 0; i < 300; i++) simModule.step(sim, { throttle: 0, steer: 0, brake: 1 });
  assert.ok(sim.state.speed < speedBefore, "braking reduces speed");
});

test("sim: no NaN in state over long runs", () => {
  const sim = build();
  for (let i = 0; i < 5000; i++) {
    const steer = Math.sin(i * 0.01) * 0.2;
    simModule.step(sim, { throttle: 0.5 + 0.3 * Math.sin(i * 0.02), steer, brake: i % 300 < 30 ? 0.5 : 0 });
    for (const v of [sim.state.position[0], sim.state.position[1], sim.state.position[2], sim.state.speed, sim.state.heading]) {
      assert.ok(Number.isFinite(v), "finite state: " + v);
    }
  }
});

test("sim: behavior is consistent across simulated frame rates", () => {
  // The same total simulated time must produce the same result whether
  // driven at 30 fps or 120 fps, thanks to the accumulator.
  const fast = build();
  const slow = build();
  const totalTime = 2.0;
  // Fast: many small frames.
  for (let t = 0; t < totalTime; t += 1 / 120) simModule.advance(fast, 1 / 120, { throttle: 0.6, steer: 0.05, brake: 0 });
  // Slow: fewer large frames.
  for (let t = 0; t < totalTime; t += 1 / 30) simModule.advance(slow, 1 / 30, { throttle: 0.6, steer: 0.05, brake: 0 });
  // Both must have integrated nearly the same number of fixed steps
  // (floating-point accumulation can differ by a step at different rates).
  assert.ok(Math.abs(fast.stepCount - slow.stepCount) <= 2,
    "step counts consistent: " + fast.stepCount + " vs " + slow.stepCount);
  // Positions must agree closely (accumulator differences are sub-step).
  const dx = Math.abs(fast.state.position[0] - slow.state.position[0]);
  const dz = Math.abs(fast.state.position[2] - slow.state.position[2]);
  assert.ok(dx < 0.05 && dz < 0.05, "frame-rate consistency: dx=" + dx + " dz=" + dz);
});

test("sim: advance caps substeps per frame", () => {
  const sim = build();
  sim.maxSubsteps = 3;
  // A huge frame: only maxSubsteps fixed steps run.
  const res = simModule.advance(sim, 10, { throttle: 0.5, steer: 0, brake: 0 });
  assert.strictEqual(res.steps, 3);
  assert.ok(res.remaining > 0, "accumulator keeps the remainder");
});

test("sim: reset restores the initial state", () => {
  const sim = build();
  for (let i = 0; i < 200; i++) simModule.step(sim, { throttle: 0.8, steer: 0, brake: 0 });
  assert.ok(sim.state.speed > 0);
  simModule.reset(sim);
  assert.strictEqual(sim.state.speed, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sim.state.position)), [0, 0, 0]);
  assert.strictEqual(sim.stepCount, 0);
  assert.strictEqual(sim.simTime, 0);
});

test("sim: collision with a world obstacle damages the vehicle", () => {
  const sim = build();
  sim.world = {
    collide: (pos) => ({ impactSpeed: sim.state.speed, x: pos[0], z: pos[2] - 1 }),
  };
  for (let i = 0; i < 100; i++) simModule.step(sim, { throttle: 0.9, steer: 0, brake: 0 });
  assert.ok(sim.collision.damage > 0, "damage accumulated");
  assert.ok(sim.collision.impactCount > 0);
});

test("sim: thermal systems track the simulation load", () => {
  const sim = build();
  for (let i = 0; i < 600; i++) {
    simModule.step(sim, { throttle: 0.9, steer: 0, brake: i % 200 < 50 ? 0.8 : 0 });
  }
  assert.ok(sim.thermal.engine.temperature > sim.thermal.engine.ambient, "engine warms");
  assert.ok(sim.thermal.tires.temperature > sim.thermal.tires.ambient, "tires warm");
});
