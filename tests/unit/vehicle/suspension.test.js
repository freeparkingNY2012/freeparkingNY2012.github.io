import test from 'node:test';
import assert from 'node:assert/strict';

import { createWheelSuspensionState, stepWheelSuspension } from '../../../src/vehicle/suspension.js';

test('wheel suspension stays within travel limits and remains non-negative', () => {
  const s = createWheelSuspensionState(0.05);
  const max = stepWheelSuspension(s, { targetCompressionM: 1.0, maxTravelM: 0.18, dt: 1 / 120 });
  assert.equal(max.state.compressionM, 0.18);
  assert.equal(max.state.bottomedOut, true);
  assert.ok(max.forceN > 0);

  const min = stepWheelSuspension(s, { targetCompressionM: -0.5, maxTravelM: 0.18, dt: 1 / 120 });
  assert.equal(min.state.compressionM, 0);
  assert.equal(min.state.toppedOut, true);
  assert.ok(min.forceN >= 0);
});

test('step response is stable and finite', () => {
  const s = createWheelSuspensionState(0.08);
  for (let i = 0; i < 60; i++) {
    const out = stepWheelSuspension(s, { targetCompressionM: 0.12, maxTravelM: 0.18, dt: 1 / 120 });
    assert.ok(Number.isFinite(out.forceN));
  }
});
