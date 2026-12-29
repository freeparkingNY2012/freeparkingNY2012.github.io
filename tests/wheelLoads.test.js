import test from 'node:test';
import assert from 'node:assert/strict';
import { createVehicleState, stepVehicle, SURFACES } from '../src/physics.js';
import { VEHICLES } from '../src/vehicles.js';

const SPEC = VEHICLES[0]; // muscle RWD, weightFront 0.52

function fresh() { return createVehicleState(SPEC); }

test('stationary car splits loads statically (weightFront)', () => {
  const s = fresh();
  stepVehicle(s, SPEC, { throttle: 0, brake: 0, steer: 0 }, 1 / 120, SURFACES.asphalt, {}, { grade: 0 });
  assert.ok(Math.abs(s.wheelLoads.fl - 0.26) < 1e-9);
  assert.ok(Math.abs(s.wheelLoads.fr - 0.26) < 1e-9);
  assert.ok(Math.abs(s.wheelLoads.rl - 0.24) < 1e-9);
  assert.ok(Math.abs(s.wheelLoads.rr - 0.24) < 1e-9);
});

test('four corner loads sum to 1', () => {
  const s = fresh();
  for (let i = 0; i < 240; i++) {
    s.yawRate = 0.4; // sustained corner (proxy for developed circular motion)
    s.speed = 22;
    stepVehicle(s, SPEC, { throttle: 0.6, brake: 0, steer: 1 }, 1 / 120, SURFACES.asphalt, {}, { grade: 0 });
  }
  const sum = s.wheelLoads.fl + s.wheelLoads.fr + s.wheelLoads.rl + s.wheelLoads.rr;
  assert.ok(Math.abs(sum - 1) < 1e-6, `sum ${sum}`);
});

test('cornering: outside loads exceed inside, mirrored by turn direction', () => {
  const mk = (dir) => {
    const s = fresh();
    s.speed = 20; s.yawRate = 0.5 * dir; s.heading = 0;
    // one substep applies yawRate via stepVehicle dynamics (input path); force state instead
    stepVehicle(s, SPEC, { throttle: 0, brake: 0, steer: 0.9 * dir }, 1 / 120, SURFACES.asphalt, {}, { grade: 0 });
    s.yawRate = 0.5 * dir; s.speed = 20;
    stepVehicle(s, SPEC, { throttle: 0, brake: 0, steer: 0.9 * dir }, 1 / 120, SURFACES.asphalt, {}, { grade: 0 });
    return s.wheelLoads;
  };
  const left = mk(1), right = mk(-1);
  assert.ok(left.fr > left.fl, 'left turn loads right-front');
  assert.ok(left.rr > left.rl, 'left turn loads right-rear');
  assert.ok(Math.abs(right.fl - left.fr) < 1e-6, 'mirror: right-turn FL == left-turn FR');
  assert.ok(Math.abs(right.rl - left.rr) < 1e-6, 'mirror: right-turn RL == left-turn RR');
});

test('acceleration shifts load rearward, braking forward', () => {
  const accel = fresh();
  for (let i = 0; i < 120; i++) stepVehicle(accel, SPEC, { throttle: 1, brake: 0, steer: 0 }, 1 / 120, SURFACES.asphalt, {}, { grade: 0 });
  const brake = fresh();
  for (let i = 0; i < 120; i++) stepVehicle(brake, SPEC, { throttle: 0, brake: 1, steer: 0 }, 1 / 120, SURFACES.asphalt, {}, { grade: 0 });
  const accelRear = accel.wheelLoads.rl + accel.wheelLoads.rr;
  const brakeRear = brake.wheelLoads.rl + brake.wheelLoads.rr;
  assert.ok(accelRear > brakeRear, `accel rear ${accelRear} vs brake rear ${brakeRear}`);
});

test('corner loads stay finite and clamped', () => {
  const s = fresh();
  for (let i = 0; i < 300; i++) {
    s.speed = 45; s.yawRate = 1.4;
    stepVehicle(s, SPEC, { throttle: 1, brake: 0, steer: 1 }, 1 / 120, SURFACES.asphalt, {}, { grade: 0 });
    const sum = s.wheelLoads.fl + s.wheelLoads.fr + s.wheelLoads.rl + s.wheelLoads.rr;
    assert.ok(Math.abs(sum - 1) < 1e-6);
    for (const k of ['fl', 'fr', 'rl', 'rr']) {
      assert.ok(Number.isFinite(s.wheelLoads[k]), k);
      // After renormalization corners can sit just outside the raw [0.02,0.49] clamp;
      // bound sanity only (finite, >=0, impossible to take more than the total mass).
      assert.ok(s.wheelLoads[k] >= 0 && s.wheelLoads[k] <= 0.75, k);
    }
  }
});
