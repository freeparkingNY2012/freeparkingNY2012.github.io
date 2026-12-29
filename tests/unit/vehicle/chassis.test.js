import test from 'node:test';
import assert from 'node:assert/strict';

import { computeAntiRollForces } from '../../../src/vehicle/antiroll.js';
import {
  computeYawAccel,
  computeBodyRoll,
  computeBodyPitch,
} from '../../../src/vehicle/yaw.js';

test('anti-roll bar lifts the more-compressed wheel and equalizes net force', () => {
  const { leftForceN, rightForceN } = computeAntiRollForces(0.05, 20000, 1.6);
  assert.ok(leftForceN > 0 && rightForceN < 0); // left compressed -> left lifted
  assert.ok(Math.abs(leftForceN + rightForceN) < 1e-6);
});

test('yaw acceleration follows front/rear force moment balance', () => {
  const yaw = computeYawAccel(4000, 2000, 1.2, 1.4, 1800);
  assert.ok(yaw > 0); // front lateral force dominates -> positive yaw
  const symmetric = computeYawAccel(3000, 3000, 1.3, 1.3, 1800);
  assert.ok(Math.abs(symmetric) < 1e-6);
});

test('body roll scales with lateral g and stays bounded', () => {
  const small = computeBodyRoll(2, 0.5, 0.08);
  const full = computeBodyRoll(9.80665, 0.5, 0.08);
  assert.ok(full > small);
  assert.ok(Math.abs(full) <= 0.08 + 1e-9);
});

test('body pitch dives negative under braking and squats positive under accel', () => {
  const brake = computeBodyPitch(-5, 0.05);
  const accel = computeBodyPitch(5, 0.05);
  assert.ok(brake < 0);
  assert.ok(accel > 0);
});
