import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../../../src/js/world.js';
import { getVehicle } from '../../../src/js/vehicles.js';
import { createVehicleState, stepVehicle, PROFILES } from '../../../src/js/physics.js';
import {
  createTelemetryRecorder,
  runTelemetryScenario,
  snapshotVehicleState,
  validateTelemetryStream,
  validateVehicleState,
} from '../../../src/vehicle/telemetry.js';

const DT = 1 / 120;
const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: false };

function scenario(vehicleId = 'mustang-gt', profile = PROFILES.assisted) {
  const world = createWorld('telemetry-validation-seed');
  world.__wetness = 0;
  const state = createVehicleState(getVehicle(vehicleId), world.spawnPoint());
  return {
    world,
    state,
    step(st, input, dt) { stepVehicle(st, input, world, profile, dt); },
  };
}

function recordScenario(sim, steps, input = () => IDLE) {
  return runTelemetryScenario({ state: sim.state, steps, step: sim.step, input, dt: DT });
}

test('telemetry snapshots contain the complete mutable vehicle state', () => {
  const sim = scenario();
  const snapshot = snapshotVehicleState(sim.state);
  for (const key of ['x', 'y', 'z', 'heading', 'u', 'v', 'yawRate', 'rpm', 'gearIdx',
    'wheelAngle', 'wheelOmega', 'suspension', 'groundY', 'tireTempC', 'tireWear',
    'brakeTempC', 'loads', 'distanceM', 'speedKph']) {
    assert.ok(Object.hasOwn(snapshot, key), `missing telemetry field ${key}`);
  }
  assert.deepEqual(snapshot.wheelAngle, sim.state.wheelAngle);
  assert.notEqual(snapshot.wheelAngle, sim.state.wheelAngle);
  assert.equal(snapshot.vehicleId, sim.state.def.id);
});

test('parked reference scenario passes telemetry invariants', () => {
  const sim = scenario();
  const recorder = recordScenario(sim, 120);
  assert.equal(recorder.length, 121);
  assert.equal(recorder.validate().valid, true, JSON.stringify(recorder.validate().violations));
  assert.ok(Math.abs(sim.state.u) < 0.02);
});

test('acceleration, braking, and steering reference scenarios pass', () => {
  const sim = scenario('gr-supra', PROFILES.simulation);
  const recorder = recordScenario(sim, 480, (index) => ({
    throttle: index < 180 ? 0.75 : index < 240 ? 0.25 : 0,
    brake: index >= 300 && index < 360 ? 0.65 : 0,
    steer: Math.sin(index * 0.013) * 0.55,
    handbrake: false,
  }));
  const result = recorder.validate();
  assert.equal(result.valid, true, JSON.stringify(result.violations.slice(0, 5)));
  assert.ok(recorder.length > 400);
  assert.ok(sim.state.distanceM > 0);
});

test('identical input scripts produce identical telemetry streams', () => {
  const script = (index) => ({
    throttle: index < 120 ? 0.8 : 0.2,
    brake: index >= 240 && index < 280 ? 0.7 : 0,
    steer: Math.sin(index * 0.02) * 0.5,
  });
  const first = recordScenario(scenario('gr-supra', PROFILES.simulation), 360, script);
  const second = recordScenario(scenario('gr-supra', PROFILES.simulation), 360, script);
  assert.deepEqual(first.toJSON(), second.toJSON());
});

test('regression scenario detects non-finite physics output', () => {
  const sim = scenario();
  const badStep = (state, input, dt) => {
    sim.step(state, input, dt);
    state.u = Number.NaN;
  };
  const recorder = runTelemetryScenario({ state: sim.state, steps: 1, step: badStep, dt: DT });
  const result = recorder.validate();
  assert.equal(result.valid, false);
  assert.ok(result.violations.some((item) => item.code === 'non_finite'));
});

test('invariant checks detect speed mismatch and negative wheel loads', () => {
  const sim = scenario();
  sim.step(sim.state, { throttle: 0.5 }, DT);
  const badSpeed = { ...sim.state, speedKph: sim.state.speedKph + 10 };
  assert.equal(validateVehicleState(badSpeed).valid, false);
  assert.ok(validateVehicleState(badSpeed).violations.some((item) => item.code === 'speed_mismatch'));
  const badLoads = { ...sim.state, loads: { ...sim.state.loads, fl: -1 } };
  assert.ok(validateVehicleState(badLoads).violations.some((item) => item.code === 'negative_load'));
});

test('stream validation detects distance regression and records remain inspectable', () => {
  const sim = scenario();
  sim.step(sim.state, { throttle: 0.5 }, DT);
  const recorder = createTelemetryRecorder();
  recorder.record(sim.state, { time: 0 });
  recorder.record({ ...sim.state, distanceM: sim.state.distanceM - 1 }, { time: DT });
  const result = validateTelemetryStream(recorder.samples);
  assert.equal(result.valid, false);
  assert.ok(result.violations.some((item) => item.code === 'distance_regression'));
  assert.equal(recorder.length, 2);
});

test('recorder buffer bound and clear preserve a usable stream', () => {
  const sim = scenario();
  const recorder = createTelemetryRecorder({ maxSamples: 2, timeStep: DT });
  recorder.record(sim.state, { time: 0 });
  recorder.record(sim.state, { time: DT });
  recorder.record(sim.state, { time: DT * 2 });
  assert.equal(recorder.length, 2);
  assert.equal(recorder.dropped, 1);
  recorder.clear();
  assert.equal(recorder.length, 0);
  assert.equal(recorder.dropped, 0);
  recorder.record(sim.state);
  assert.equal(recorder.length, 1);
});
