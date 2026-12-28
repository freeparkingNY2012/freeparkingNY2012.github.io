import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeAckermannAngles,
  computeSelfAligningTorque,
  stepSteeringState,
} from '../../../src/vehicle/steering.js';

test('steering angle respects lock limits', () => {
  const state = { wheelAngleRad: 0, steeringWheelAngleRad: 0 };
  for (let i = 0; i < 120; i++) {
    stepSteeringState(state, { driverInput: 1.0, maxWheelLockRad: 0.5, dt: 1 / 120 });
  }
  assert.ok(Math.abs(state.wheelAngleRad) <= 0.5 + 1e-6);
});

test('self-aligning torque opposes steering angle to return straight', () => {
  const rightTurn = computeSelfAligningTorque({ steerAngleRad: 0.3, speedMs: 25 });
  const leftTurn = computeSelfAligningTorque({ steerAngleRad: -0.3, speedMs: 25 });
  assert.ok(rightTurn < 0);
  assert.ok(leftTurn > 0);
});

test('Ackermann inner wheel turns more sharply than outer wheel', () => {
  const { leftRad, rightRad } = computeAckermannAngles(0.3, 2.7, 1.6);
  assert.ok(rightRad > leftRad);
});
