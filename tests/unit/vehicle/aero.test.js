import test from 'node:test';
import assert from 'node:assert/strict';

import { computeAeroForces } from '../../../src/vehicle/aero.js';

test('aero drag scales quadratically with speed', () => {
  const a = computeAeroForces({ speedMs: 20, dragCoeff: 0.32, frontalAreaM2: 2.2 });
  const b = computeAeroForces({ speedMs: 40, dragCoeff: 0.32, frontalAreaM2: 2.2 });
  assert.ok(Math.abs(b.dragN / a.dragN - 4.0) < 1e-6);
});

test('slipstream reduces aerodynamic drag', () => {
  const clean = computeAeroForces({ speedMs: 50, slipstreamFactor: 0 });
  const draft = computeAeroForces({ speedMs: 50, slipstreamFactor: 0.3 });
  assert.ok(draft.dragN < clean.dragN);
});
