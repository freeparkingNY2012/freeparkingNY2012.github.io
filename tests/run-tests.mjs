// Headless Node.js unit & determinism test suite for Drive America.

import assert from 'node:assert/strict';
import { createPRNG, hashCoords } from '../src/core/prng.js';
import { clamp, lerp, wrapAngle, GRAVITY } from '../src/core/math.js';
import { createFixedLoop } from '../src/core/loop.js';
import { migrateSave, getDefaultSave } from '../src/core/storage.js';
import { queryRoadAt, getHighwayCenterX } from '../src/world/road-network.js';
import { generateChunkData } from '../src/world/chunk-manager.js';
import { computeTireForce } from '../src/sim/tire.js';
import { evaluateEngineTorque, computeAxleTorqueSplit } from '../src/sim/powertrain.js';
import { createVehicleState, stepVehicle } from '../src/sim/vehicle.js';
import { recommendTierFromFrameTimes } from '../src/render/benchmark.js';
import { getWeatherState } from '../src/world/weather.js';
import { resolveTrafficCollisions } from '../src/sim/traffic.js';
import { getWheelSupportStatus } from '../src/input/wheel-adapter.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('Running Drive America unit tests...');

test('PRNG determinism for identical seed', () => {
  const a = createPRNG(12345);
  const b = createPRNG(12345);
  for (let i = 0; i < 10; i++) assert.equal(a.next(), b.next());
});

test('Spatial hash determinism and divergence', () => {
  assert.equal(hashCoords(42, 3, -5), hashCoords(42, 3, -5));
  assert.notEqual(hashCoords(42, 3, -5), hashCoords(42, 4, -5));
});

test('Math helpers', () => {
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(lerp(0, 100, 0.25), 25);
  assert.ok(Math.abs(wrapAngle(Math.PI * 3) - Math.PI) < 1e-6 || Math.abs(wrapAngle(Math.PI * 3) + Math.PI) < 1e-6);
});

test('Fixed-timestep loop accumulates stably across refresh rates', () => {
  const loop = createFixedLoop(1 / 120, 8);
  let steps = 0;
  loop.advance(1 / 60, () => { steps++; });
  assert.equal(steps, 2);
});

test('Save migration preserves defaults for missing keys', () => {
  const migrated = migrateSave({ worldSeed: 999 });
  assert.equal(migrated.worldSeed, 999);
  assert.equal(migrated.version, getDefaultSave().version);
  assert.equal(migrated.hudPreset, 'driving');
});

test('Road surface differentiates asphalt from grass', () => {
  const cx = getHighwayCenterX(100);
  const onRoad = queryRoadAt(cx, 100, 20261228);
  const offRoad = queryRoadAt(cx + 80, 100, 20261228);
  assert.equal(onRoad.onRoad, true);
  assert.equal(offRoad.onRoad, false);
  assert.ok(onRoad.friction > offRoad.friction);
});

test('Chunk generation is deterministic for same seed & coords', () => {
  const c1 = generateChunkData(20261228, 2, -1);
  const c2 = generateChunkData(20261228, 2, -1);
  assert.deepEqual(c1, c2);
});

test('Tire model produces force proportional to slip and respects load', () => {
  const low = computeTireForce({ normalLoadN: 2500, slipRatio: 0.15, slipAngleRad: 0.05 });
  const high = computeTireForce({ normalLoadN: 5000, slipRatio: 0.15, slipAngleRad: 0.05 });
  assert.ok(high.fx > low.fx);
  assert.ok(high.fy > low.fy);
});

test('Powertrain drivetrain torque split matches FWD/RWD/AWD', () => {
  const fwd = computeAxleTorqueSplit('FWD', 1000);
  const rwd = computeAxleTorqueSplit('RWD', 1000);
  const awd = computeAxleTorqueSplit('AWD', 1000);
  assert.equal(fwd.front, 1000);
  assert.equal(rwd.rear, 1000);
  assert.equal(awd.front + awd.rear, 1000);
});

test('Vehicle static weight distribution conserves total weight', () => {
  const v = createVehicleState('muscle_gt', 20261228);
  const expected = v.spec.massKg * GRAVITY;
  assert.ok(Math.abs((v.frontLoadN + v.rearLoadN) - expected) < 0.1);
});

test('Vehicle accelerates under throttle and shifts forward', () => {
  const v = createVehicleState('muscle_gt', 20261228);
  const z0 = v.z;
  for (let i = 0; i < 360; i++) {
    stepVehicle(v, { throttle: 1, brake: 0, steer: 0, handbrake: 0 }, 1 / 120, { seed: 20261228 });
  }
  assert.ok(v.speed > 10, `Expected speed > 10 m/s, got ${v.speed}`);
  assert.ok(v.z > z0);
  assert.ok(v.frontLoadN < v.spec.massKg * GRAVITY * v.spec.frontWeightDist); // Load transferred rearward
});

test('Vehicle braking transfers load forward', () => {
  const v = createVehicleState('muscle_gt', 20261228);
  v.vx = 0; v.vz = 25; v.heading = 0;
  for (let i = 0; i < 20; i++) {
    stepVehicle(v, { throttle: 0, brake: 1, steer: 0, handbrake: 0 }, 1 / 120, { seed: 20261228 });
  }
  assert.ok(v.longAccel < 0);
  assert.ok(v.frontLoadN > v.spec.massKg * GRAVITY * v.spec.frontWeightDist);
});

test('Engine torque respects rev limiter cut', () => {
  const v = createVehicleState('muscle_gt', 20261228);
  const tMid = evaluateEngineTorque(v.spec, 4600, 1.0);
  const tCut = evaluateEngineTorque(v.spec, v.spec.redlineRpm + 50, 1.0);
  assert.ok(tMid > 400);
  assert.equal(tCut, 0);
});

test('Benchmark recommender picks tier from frame times', () => {
  const fast = Array(60).fill(8.0);
  const slow = Array(60).fill(32.0);
  assert.equal(recommendTierFromFrameTimes(fast, 60).tier, 'ultra');
  assert.equal(recommendTierFromFrameTimes(slow, 60).tier, 'low');
});

test('Weather rain lowers surface grip compared to clear weather', () => {
  const clear = createVehicleState('muscle_gt', 20261228);
  const rain = createVehicleState('muscle_gt', 20261228);
  stepVehicle(clear, { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, 1 / 120, { seed: 20261228, weather: 'clear' });
  stepVehicle(rain, { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, 1 / 120, { seed: 20261228, weather: 'rain' });
  assert.ok(rain.surfaceFriction < clear.surfaceFriction);
  assert.ok(rain.surface.endsWith('_wet'));
  assert.ok(getWeatherState('rain').rainIntensity > 0);
});

test('Traffic collision resolution separates vehicles and adds damage', () => {
  const v = createVehicleState('muscle_gt', 20261228);
  v.vx = 0; v.vz = 15;
  const agent = [{ x: v.x, z: v.z + 1.0 }];
  const hit = resolveTrafficCollisions(v, agent);
  assert.equal(hit, true);
  assert.ok(v.damage > 0);
  assert.ok(Math.hypot(v.x - agent[0].x, v.z - agent[0].z) >= 2.59);
});

test('Wheel adapter reports honest WebHID / FFB status', () => {
  const status = getWheelSupportStatus();
  assert.equal(status.torqueFFBUniversal, false);
  assert.equal(status.rumbleIsNotTorque, true);
});

console.log(`ALL ${passed} TESTS PASSED`);
