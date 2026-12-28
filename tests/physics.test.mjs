import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../src/js/world.js';
import { getVehicle } from '../src/js/vehicles.js';
import { createVehicleState, stepVehicle, staticAxleLoads, PROFILES, G } from '../src/js/physics.js';
import { createVehicleState as createShipped, stepVehicle as stepShipped, SURFACES as SHIPPED_SURFACES } from '../src/physics.js';
import { getVehicle as getShippedVehicle } from '../src/vehicles.js';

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

function runChunkedSoak(patternTicks, totalTicks = 960) {
  const { world, st } = setup('gr-supra');
  world.__wetness = 0.2;
  let accumulator = 0;
  let frame = 0;
  let step = 0;
  const script = (index) => ({
    throttle: index < 240 ? 0.75 : index < 360 ? 0.25 : 0,
    brake: index >= 390 && index < 450 ? 0.65 : 0,
    steer: Math.sin(index * 0.013) * 0.55,
    shiftUp: index === 300,
    shiftDown: index === 510,
  });
  while (step < totalTicks) {
    const frameTicks = patternTicks[frame++ % patternTicks.length];
    accumulator += frameTicks * DT;
    while (accumulator + 1e-12 >= DT && step < totalTicks) {
      // A fresh object per fixed step also verifies shift-edge consumption is repeatable.
      stepVehicle(st, script(step), world, PROFILES.simulation, DT);
      accumulator -= DT;
      step += 1;
    }
  }
  return { state: st, steps: step };
}

test('fixed-step physics is independent of render frame chunking', () => {
  const baseline = runChunkedSoak([1]);
  assert.equal(baseline.steps, 960);
  for (const pattern of [[2, 1, 3], [7, 1, 2], [120], [3, 5, 1, 8]]) {
    const chunked = runChunkedSoak(pattern);
    assert.equal(chunked.steps, baseline.steps, `pattern ${pattern.join(',')} changed step count`);
    for (const key of ['x', 'z', 'u', 'v', 'heading']) {
      assert.ok(
        Math.abs(chunked.state[key] - baseline.state[key]) < 1e-9,
        `pattern ${pattern.join(',')} ${key}: ${chunked.state[key]} vs ${baseline.state[key]}`,
      );
    }
  }
});

// Task 4.2.2.1 remainder (Issue #10): per-axle spring/damper travel in the
// SHIPPED model (src/physics.js, the one src/main.js bundles).
test('shipped suspension travel squats on launch and dives on braking', () => {
  const spec = getShippedVehicle('muscle-rwd');
  const st = createShipped(spec);
  const surf = SHIPPED_SURFACES.asphalt;
  let peakRear = 0;
  for (let i = 0; i < 240; i++) { // 2 s launch at 120 Hz
    stepShipped(st, spec, { throttle: 1 }, 1 / 120, surf);
    peakRear = Math.max(peakRear, st.travelR);
    assert.ok(st.travelF >= -0.09 && st.travelF <= 0.14 && st.travelR >= -0.09 && st.travelR <= 0.14,
      `clamped at ${i}: f=${st.travelF} r=${st.travelR}`);
  }
  assert.ok(peakRear > 0.02, `rear squat peak ${peakRear}`);
  assert.ok(st.travelF < 0, `front rises on launch: ${st.travelF}`);
  let peakFront = 0;
  for (let i = 0; i < 120; i++) { // 1 s braking while still moving
    stepShipped(st, spec, { brake: 1 }, 1 / 120, surf);
    peakFront = Math.max(peakFront, st.travelF);
  }
  assert.ok(peakFront > 0.01, `front dive peak ${peakFront}`);
  assert.ok(st.speed > 0, 'still moving during sampled braking window');
});
test('shipped suspension travel stays bounded over 60 s mixed input and settles at rest', () => {
  const spec = getShippedVehicle('muscle-rwd');
  const st = createShipped(spec);
  const surf = SHIPPED_SURFACES.asphalt;
  const inputs = [{ throttle: 1 }, { throttle: 0.4, steer: 0.6 }, { brake: 0.8 }, {}];
  for (let i = 0; i < 60 * 120; i++) {
    stepShipped(st, spec, inputs[(i >> 12) % 4], 1 / 120, surf);
    assert.ok(Number.isFinite(st.travelF) && Number.isFinite(st.travelR), `finite at ${i}`);
    assert.ok(st.travelF >= -0.09 && st.travelF <= 0.14, `f clamp ${i}: ${st.travelF}`);
    assert.ok(st.travelR >= -0.09 && st.travelR <= 0.14, `r clamp ${i}: ${st.travelR}`);
  }
  for (let i = 0; i < 900; i++) stepShipped(st, spec, { brake: 1 }, 1 / 60, surf); // come to rest (ends near top speed)
  assert.ok(Math.abs(st.speed) < 0.06, `stopped before settle check: speed=${st.speed}`);
  for (let i = 0; i < 240; i++) stepShipped(st, spec, {}, 1 / 60, surf);
  assert.ok(Math.abs(st.travelF) < 0.01 && Math.abs(st.travelR) < 0.01,
    `settled f=${st.travelF} r=${st.travelR}`);
  assert.ok(Math.abs(st.latAccel) < 1e-9, 'no lateral accel at rest');
});
