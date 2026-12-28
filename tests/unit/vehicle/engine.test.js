import test from 'node:test';
import assert from 'node:assert/strict';

import { sampleTorqueCurve, stepEngine } from '../../../src/vehicle/engine.js';

test('torque curve interpolates linearly between points', () => {
  const curve = [[1000, 200], [3000, 400], [6000, 350]];
  assert.equal(sampleTorqueCurve(curve, 2000), 300);
});

test('rev limiter caps RPM and cuts torque', () => {
  const state = { rpm: 7100, torqueNm: 0, limiterActive: false, powerKw: 0 };
  stepEngine(state, { throttle: 1, targetRpmFromWheels: 9000, redlineRpm: 7200, limiterCutRpm: 7350, dt: 0.05 });
  assert.ok(state.rpm <= 7350);
  assert.equal(state.limiterActive, true);
});

test('engine braking produces negative torque off throttle', () => {
  const state = { rpm: 4000, torqueNm: 0, limiterActive: false, powerKw: 0 };
  stepEngine(state, { throttle: 0, targetRpmFromWheels: 4000, dt: 1 / 120 });
  assert.ok(state.torqueNm < 0);
});
