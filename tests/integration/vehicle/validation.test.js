"use strict";
// Integration: telemetry and validation (task 4.2.2.1).
// Telemetry recording, invariant checks, and regression scenarios
// detecting known-bad behavior.
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const VEHICLE_FILES = [
  "math.js", "rng.js", "state.js", "mass.js", "tires.js", "suspension.js",
  "steering.js", "engine.js", "drivetrain.js", "brakes.js", "aero.js",
  "collision.js", "thermal.js", "sim.js", "telemetry.js",
];

function loadVehicle() {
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

function buildSim() {
  const DA = loadVehicle();
  return { DA, sim: DA.vehicleSim.createSim({ timestep: 1 / 120, vehicleParams: { mass: 1500, wheelbase: 2.7, tireRadius: 0.34 } }) };
}

test("telemetry: sample records the full state set", () => {
  const { DA, sim } = buildSim();
  for (let i = 0; i < 10; i++) DA.vehicleSim.step(sim, { throttle: 0.5, steer: 0, brake: 0 });
  const sample = DA.vehicleTelemetry.sampleOf(sim);
  for (const field of DA.vehicleTelemetry.FIELDS) {
    assert.ok(sample[field] !== undefined, "missing field " + field);
  }
  assert.ok(Array.isArray(sample.position) && sample.position.length === 3);
});

test("telemetry: stream records and caps samples", () => {
  const { DA, sim } = buildSim();
  const stream = new DA.vehicleTelemetry.TelemetryStream(50);
  for (let i = 0; i < 100; i++) {
    DA.vehicleSim.step(sim, { throttle: 0.5, steer: 0, brake: 0 });
    stream.record(sim);
  }
  assert.strictEqual(stream.size(), 50, "capped at capacity");
  const samples = stream.samples();
  assert.ok(samples[0].t < samples[49].t, "chronological order");
  assert.ok(stream.latest().speed >= 0);
});

test("telemetry: stream clear and latest", () => {
  const { DA, sim } = buildSim();
  const stream = new DA.vehicleTelemetry.TelemetryStream();
  assert.strictEqual(stream.latest(), null);
  stream.record(sim);
  assert.strictEqual(stream.size(), 1);
  stream.clear();
  assert.strictEqual(stream.size(), 0);
  assert.strictEqual(stream.latest(), null);
});

test("validation: invariants pass on reference scenarios", () => {
  for (const scenario of ["straightAcceleration", "brakingFromSpeed", "constantTurn", "slalom"]) {
    const { DA, sim } = buildSim();
    const { stream } = DA.vehicleTelemetry.runScenario(sim, scenario, { duration: 2, steps: 240 });
    const result = DA.vehicleTelemetry.runInvariants(stream.samples());
    assert.ok(result.passed, scenario + " invariants: " + JSON.stringify(result.results));
  }
});

test("validation: speed non-negativity invariant catches bad data", () => {
  const { DA } = buildSim();
  const samples = [
    { t: 0, speed: 10, position: [0, 0, 0], damage: 0, throttle: 0, brake: 0, steerAngle: 0, engineTemp: 20, brakeTemp: 20, tireTemp: 20 },
    { t: 1, speed: -5, position: [0, 0, 0], damage: 0, throttle: 0, brake: 0, steerAngle: 0, engineTemp: 20, brakeTemp: 20, tireTemp: 20 },
  ];
  const result = DA.vehicleTelemetry.runInvariants(samples, ["speedNonNegative"]);
  assert.strictEqual(result.passed, false);
  assert.ok(result.results.speedNonNegative.length > 0);
});

test("validation: damage bounds invariant catches over-damage", () => {
  const { DA } = buildSim();
  const samples = [
    { t: 0, speed: 10, position: [0, 0, 0], damage: 0.5, throttle: 0, brake: 0, steerAngle: 0, engineTemp: 20, brakeTemp: 20, tireTemp: 20 },
    { t: 1, speed: 10, position: [0, 0, 0], damage: 1.5, throttle: 0, brake: 0, steerAngle: 0, engineTemp: 20, brakeTemp: 20, tireTemp: 20 },
  ];
  const result = DA.vehicleTelemetry.runInvariants(samples, ["damageBounded"]);
  assert.strictEqual(result.passed, false);
});

test("validation: controls bounds invariant catches bad values", () => {
  const { DA } = buildSim();
  const samples = [
    { t: 0, speed: 10, position: [0, 0, 0], damage: 0, throttle: 1.2, brake: 0, steerAngle: 0, engineTemp: 20, brakeTemp: 20, tireTemp: 20 },
  ];
  const result = DA.vehicleTelemetry.runInvariants(samples, ["controlsBounded"]);
  assert.strictEqual(result.passed, false);
});

test("validation: temperature invariant catches NaN", () => {
  const { DA } = buildSim();
  const samples = [
    { t: 0, speed: 10, position: [0, 0, 0], damage: 0, throttle: 0, brake: 0, steerAngle: 0, engineTemp: NaN, brakeTemp: 20, tireTemp: 20 },
  ];
  const result = DA.vehicleTelemetry.runInvariants(samples, ["temperaturesFinite"]);
  assert.strictEqual(result.passed, false);
});

test("validation: regression scenario detects broken braking", () => {
  const { DA } = buildSim();
  const { sim } = buildSim();
  const { stream } = DA.vehicleTelemetry.runScenario(sim, "brakingFromSpeed", { duration: 2, steps: 240 });
  const samples = stream.samples();
  // After the brake phase begins (past the halfway point), the speed must
  // decrease. A regression that ignores braking would keep climbing.
  const mid = Math.floor(samples.length / 2);
  const speedAtMid = samples[mid].speed;
  const speedAtEnd = samples[samples.length - 1].speed;
  assert.ok(speedAtEnd < speedAtMid, "braking reduces speed: " + speedAtMid + " -> " + speedAtEnd);
});

test("validation: regression scenario detects runaway speed", () => {
  const { DA } = buildSim();
  const { sim } = buildSim();
  const { stream } = DA.vehicleTelemetry.runScenario(sim, "straightAcceleration", { duration: 2, steps: 240 });
  const samples = stream.samples();
  const last = samples[samples.length - 1];
  // A physically sane vehicle must not exceed a reasonable speed.
  assert.ok(last.speed < 100, "no runaway: " + last.speed);
});

test("validation: steering invariant respects lock limits", () => {
  const { DA } = buildSim();
  const { sim } = buildSim();
  // Full lock steering with throttle.
  for (let i = 0; i < 200; i++) DA.vehicleSim.step(sim, { throttle: 0.7, steer: 1, brake: 0 });
  const result = DA.vehicleTelemetry.runInvariants([DA.vehicleTelemetry.sampleOf(sim)], ["steerBounded"]);
  assert.ok(result.passed, "steer stays within lock: " + JSON.stringify(result.results));
});

test("validation: position finite invariant over a long scenario", () => {
  const { DA } = buildSim();
  const { sim } = buildSim();
  const { stream } = DA.vehicleTelemetry.runScenario(sim, "slalom", { duration: 5, steps: 600 });
  const result = DA.vehicleTelemetry.runInvariants(stream.samples(), ["positionFinite"]);
  assert.ok(result.passed, "positions stay finite: " + JSON.stringify(result.results));
});

test("validation: unknown scenario throws", () => {
  const { DA, sim } = buildSim();
  assert.throws(() => DA.vehicleTelemetry.runScenario(sim, "bogus"), /Unknown scenario/);
});
