import test from 'node:test';
import assert from 'node:assert/strict';

import { computeBrakeForces } from '../../../src/vehicle/braking.js';

test('brake bias distributes more force to front axle', () => {
  const out = computeBrakeForces({ brakeInput: 0.5, frontBias: 0.65, frontLoadN: 9000, rearLoadN: 7000, mu: 1.2 });
  assert.ok(out.frontBrakeN > out.rearBrakeN);
});

test('high disc temperature reduces brake fade factor', () => {
  const cool = computeBrakeForces({ brakeInput: 0.8, discTempC: 150 });
  const hot = computeBrakeForces({ brakeInput: 0.8, discTempC: 700 });
  assert.ok(hot.fade < cool.fade);
});

test('ABS caps brake force at available tire grip', () => {
  const out = computeBrakeForces({ brakeInput: 1.0, maxBrakeForceN: 25000, frontLoadN: 4000, rearLoadN: 3000, mu: 0.6, absEnabled: true });
  assert.equal(out.frontAbsActive, true);
  assert.ok(out.frontBrakeN <= 4000 * 0.6 + 1e-6);
});
