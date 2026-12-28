import test from 'node:test';
import assert from 'node:assert/strict';

import { createDamageState, applyImpact, computePowerMultiplier } from '../../../src/vehicle/damage.js';

test('frontal impact damages front zone and reduces power multiplier', () => {
  const dmg = createDamageState();
  applyImpact(dmg, { impactSpeedMs: 18, relativeAngleRad: 0 });
  assert.ok(dmg.front > 0);
  assert.ok(dmg.engine > 0);
  assert.ok(computePowerMultiplier(dmg) < 1.0);
});

test('low-speed nudge causes no structural damage', () => {
  const dmg = createDamageState();
  applyImpact(dmg, { impactSpeedMs: 0.5, relativeAngleRad: 0 });
  assert.equal(dmg.total, 0);
});
