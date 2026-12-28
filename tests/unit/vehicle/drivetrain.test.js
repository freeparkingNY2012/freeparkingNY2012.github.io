import test from 'node:test';
import assert from 'node:assert/strict';

import { computeWheelTorque, distributeDifferentialTorque } from '../../../src/vehicle/drivetrain.js';

test('wheel torque scales with gear ratio, final drive, and clutch engagement', () => {
  const full = computeWheelTorque({ engineTorqueNm: 400, gearRatio: 3.0, finalDrive: 3.5, clutchEngagement: 1, efficiency: 0.9 });
  const half = computeWheelTorque({ engineTorqueNm: 400, gearRatio: 3.0, finalDrive: 3.5, clutchEngagement: 0.5, efficiency: 0.9 });
  assert.ok(Math.abs(half - full * 0.5) < 1e-6);
});

test('LSD transfers torque to slower wheel while preserving total torque', () => {
  const out = distributeDifferentialTorque({
    totalTorqueNm: 600,
    leftWheelSpeedRadS: 50,
    rightWheelSpeedRadS: 30,
    type: 'lsd',
    lsdLockFactor: 0.5,
  });
  assert.ok(Math.abs(out.leftTorqueNm + out.rightTorqueNm - 600) < 1e-6);
  assert.ok(out.rightTorqueNm > out.leftTorqueNm);
});
