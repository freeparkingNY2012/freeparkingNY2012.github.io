import test from 'node:test';
import assert from 'node:assert/strict';

import { createSignalController, stepSignalController, getSignalPhases } from '../../../src/world/signals.js';

test('conflicting approaches are never green simultaneously', () => {
  const ctrl = createSignalController({ greenSec: 10, yellowSec: 3, allRedSec: 1 });
  for (let i = 0; i < 60; i++) {
    const p = stepSignalController(ctrl, 0.5);
    assert.ok(!(p.ns === 'green' && p.ew === 'green'));
  }
});

test('controller cycles through green, yellow, and red phases', () => {
  const ctrl = createSignalController({ greenSec: 10, yellowSec: 3, allRedSec: 1, offsetSec: 0 });
  assert.equal(getSignalPhases(ctrl).ns, 'green');
  stepSignalController(ctrl, 11);
  assert.equal(getSignalPhases(ctrl).ns, 'yellow');
  stepSignalController(ctrl, 4);
  assert.equal(getSignalPhases(ctrl).ew, 'green');
});
