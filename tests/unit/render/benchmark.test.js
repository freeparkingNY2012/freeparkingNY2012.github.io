import test from 'node:test';
import assert from 'node:assert/strict';

import { analyzeFrameTimes, selectOptimalQualityTier } from '../../../src/render/benchmark.js';

test('analyzeFrameTimes computes FPS, percentiles, and target compliance', () => {
  const samples = Array.from({ length: 100 }, () => 15.5);
  const res = analyzeFrameTimes(samples, 60);
  assert.equal(res.sampleCount, 100);
  assert.ok(res.avgFps > 60);
  assert.equal(res.jankRatio, 0);
  assert.equal(res.meetsTarget, true);
});

test('selectOptimalQualityTier picks highest tier meeting target FPS', () => {
  const pick = selectOptimalQualityTier({
    ultra: Array(50).fill(28),
    high: Array(50).fill(15),
    medium: Array(50).fill(11),
    low: Array(50).fill(8),
  }, 60);
  assert.equal(pick, 'high');
});
