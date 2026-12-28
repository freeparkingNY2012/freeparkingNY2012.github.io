import test from 'node:test';
import assert from 'node:assert/strict';

import { applyAxisCalibration } from '../../../src/input/calibration.js';

test('dead-zone zeroes small noise and preserves full range', () => {
  assert.equal(applyAxisCalibration(0.05, { deadzone: 0.08 }), 0);
  assert.equal(applyAxisCalibration(-0.05, { deadzone: 0.08 }), 0);
  assert.equal(applyAxisCalibration(1.0, { deadzone: 0.08 }), 1);
  assert.equal(applyAxisCalibration(-1.0, { deadzone: 0.08 }), -1);
});

test('expo curve softens mid-range response and invert flips sign', () => {
  const lin = applyAxisCalibration(0.5, { deadzone: 0, expo: 1.0 });
  const soft = applyAxisCalibration(0.5, { deadzone: 0, expo: 2.0 });
  assert.ok(soft < lin);
  assert.equal(applyAxisCalibration(0.5, { deadzone: 0, invert: true }), -0.5);
});
