import test from 'node:test';
import assert from 'node:assert/strict';

import { ReplayRecorder } from '../../../src/core/replay.js';

test('ReplayRecorder round-trips frames deterministically via JSON', () => {
  const rec = new ReplayRecorder(1776, 1 / 120);
  rec.record({ throttle: 1, brake: 0, steer: 0.25, handbrake: false }, { speedMs: 12.5, rpm: 3400, gear: 2 });
  rec.record({ throttle: 0, brake: 0.8, steer: 0, handbrake: true }, { speedMs: 8.1, rpm: 2200, gear: 2 });

  const restored = ReplayRecorder.fromJSON(rec.toJSON());
  assert.equal(restored.seed, 1776);
  assert.equal(restored.frames.length, 2);
  assert.equal(restored.frames[0].c.steer, 0.25);
  assert.equal(restored.frames[1].c.handbrake, true);
  assert.equal(restored.frames[0].s.speedMs, 12.5);
});
