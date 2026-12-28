import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeSlipRatio,
  computeSlipAngle,
  computeLoadSensitiveGrip,
  computeTireForces,
} from '../../../src/vehicle/tires.js';

test('tire forces are bounded by peak grip under combined slip', () => {
  const res = computeTireForces({
    verticalLoadN: 4500,
    baseMu: 1.1,
    surfaceGrip: 1.0,
    slipRatio: 0.9,
    slipAngleRad: 0.45,
  });
  const mag = Math.hypot(res.fxN, res.fyN);
  assert.ok(mag <= res.peakForceN + 1e-6);
  assert.ok(res.utilization >= 0 && res.utilization <= 1);
});

test('load sensitivity reduces peak friction coefficient at higher loads', () => {
  const light = computeLoadSensitiveGrip(1.1, 2500, 4000, 0.05);
  const heavy = computeLoadSensitiveGrip(1.1, 7000, 4000, 0.05);
  assert.ok(heavy < light);
});

test('no NaN under extreme or invalid slip inputs', () => {
  assert.ok(Number.isFinite(computeSlipRatio(NaN, Infinity)));
  assert.ok(Number.isFinite(computeSlipAngle(NaN, 0)));
  const res = computeTireForces({ verticalLoadN: 4000, slipRatio: 999, slipAngleRad: -999 });
  assert.ok(Number.isFinite(res.fxN) && Number.isFinite(res.fyN));
});
