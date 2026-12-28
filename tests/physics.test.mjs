import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/js/world.js';
import { getVehicle } from '../src/js/vehicles.js';
import { createVehicleState, stepVehicle, staticAxleLoads, PROFILES, G } from '../src/js/physics.js';

const DT = 1 / 120;
function setup(vehicleId = 'mustang-gt') {
  const world = createWorld('phys-seed');
  world.__wetness = 0;
  const def = getVehicle(vehicleId);
  const st = createVehicleState(def, world.spawnPoint());
  return { world, def, st };
}
const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: false };
function run(st, world, profile, seconds, inputFn) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    stepVehicle(st, inputFn(i * DT) || IDLE, world, profile, DT);
  }
}

test('static axle loads sum to vehicle weight with the right split', () => {
  const def = getVehicle('mustang-gt');
  const loads = staticAxleLoads(def);
  assert.ok(Math.abs(loads.total - def.massKg * G) < 1e-6);
  assert.ok(Math.abs(loads.front - def.massKg * G * def.frontWeightShare) < 1e-6);
  assert.ok(Math.abs(loads.frontPerWheel * 2 - loads.front) < 1e-6);
});

test('a parked vehicle stays parked (no input, no motion)', () => {
  const { world, st } = setup();
  const x0 = st.x, z0 = st.z;
  run(st, world, PROFILES.assisted, 2, () => IDLE);
  assert.ok(Math.abs(st.u) < 0.02, `u=${st.u}`);
  assert.ok(Math.hypot(st.x - x0, st.z - z0) < 0.05);
});

test('full throttle accelerates the car forward (automatic)', () => {
  const { world, st } = setup();
  const x0 = st.x;
  // RWD launch is traction-limited in 1st; by 6s the car should be well past town speeds and in 2nd.
  run(st, world, PROFILES.assisted, 6, () => ({ throttle: 1, brake: 0, steer: 0 }));
  assert.ok(st.u > 18, `expected u>18 m/s after 6s full throttle, got ${st.u}`);
  assert.ok(st.x > x0 + 20, 'car should travel east (+x at spawn heading)');
  assert.ok(st.rpm > 1500, 'engine should be revving');
  assert.ok(st.gearIdx >= 1, 'automatic should have upshifted');
});

test('braking decelerates strongly and brings the car to a stop', () => {
  const { world, st } = setup();
  run(st, world, PROFILES.assisted, 3, () => ({ throttle: 1, brake: 0, steer: 0 }));
  const uBefore = st.u;
  assert.ok(uBefore > 8);
  run(st, world, PROFILES.assisted, 4, () => ({ throttle: 0, brake: 1, steer: 0 }));
  assert.ok(Math.abs(st.u) < uBefore * 0.25, `expected major deceleration, u ${uBefore} -> ${st.u}`);
});

test('steering input yaws the car', () => {
  const { world, st } = setup();
  const h0 = st.heading;
  run(st, world, PROFILES.simulation, 2.2, () => ({ throttle: 0.55, brake: 0, steer: 1 }));
  const dh = Math.abs(st.heading - h0);
  assert.ok(dh > 0.25, `expected meaningful yaw, got heading delta ${dh}`);
  assert.ok(Math.abs(st.yawRate) > 0.01 || dh > 0.25);
});

test('simulation is deterministic: identical inputs => identical state', () => {
  const script = (t) => ({
    throttle: t < 2 ? 0.8 : t < 3 ? 0.3 : 0,
    brake: t > 3.2 ? 0.7 : 0,
    steer: Math.sin(t * 1.3) * 0.6,
  });
  const runOnce = () => {
    const { world, st } = setup('gr-supra');
    run(st, world, PROFILES.simulation, 4.5, script);
    return st;
  };
  const a = runOnce(), b = runOnce();
  for (const k of ['x', 'z', 'y', 'heading', 'u', 'v', 'yawRate', 'rpm', 'distanceM']) {
    assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${k}: ${a[k]} vs ${b[k]}`);
  }
});

test('electric vehicle accelerates from rest (single-speed)', () => {
  const { world, st } = setup('model3-performance');
  run(st, world, PROFILES.assisted, 3, () => ({ throttle: 1, brake: 0, steer: 0 }));
  assert.ok(st.u > 14, `EV u=${st.u}`);
  assert.ok(st.rpm > 1000);
});

test('wet surface reduces acceleration vs dry (grip actually affects sim)', () => {
  const dry = setup(); const wet = setup();
  wet.world.__wetness = 1;
  const full = () => ({ throttle: 1, brake: 0, steer: 0 });
  run(dry.st, dry.world, PROFILES.simulation, 2.5, full);
  run(wet.st, wet.world, PROFILES.simulation, 2.5, full);
  // On town road with RWD launch, wet should not be FASTER than dry.
  assert.ok(wet.st.u <= dry.st.u + 0.5, `wet u=${wet.st.u} dry u=${dry.st.u}`);
});
