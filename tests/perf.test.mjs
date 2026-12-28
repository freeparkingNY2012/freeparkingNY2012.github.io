import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeBenchmarkProfiles, sanitizeBenchmarkEntry, recordBenchmarkProfile, recommendQuality, formatBenchmarkProfiles } from '../src/perf.js';
import { migrateSave } from '../src/save.js';

test('sanitizeBenchmarkProfiles: null-safe, tier-validated, bounded', () => {
  assert.deepEqual(sanitizeBenchmarkProfiles(null), { low: null, medium: null, high: null });
  assert.deepEqual(sanitizeBenchmarkProfiles('junk'), { low: null, medium: null, high: null });
  const p = sanitizeBenchmarkProfiles({
    high: { q: 'high', ms: 12.5, fps: 80, calls: 340, targetFps: 60, at: 123 },
    ultra: { q: 'ultra', ms: 5 },
    low: { q: 'low', ms: -3 },
    medium: { q: 'medium', ms: 999999 },
  });
  assert.equal(p.ultra, undefined);
  assert.equal(p.low, null);
  assert.equal(p.high.ms, 12.5);
  assert.equal(p.high.fps, 80);
  assert.equal(p.medium.ms, 10000, 'ms clamped to the sane ceiling');
  assert.ok(p.medium.fps >= 0.1 && p.medium.fps <= 1000);
});

test('sanitizeBenchmarkEntry derives fps from ms when fps missing/invalid', () => {
  const e = sanitizeBenchmarkEntry({ q: 'low', ms: 20 });
  assert.ok(Math.abs(e.fps - 50) < 1e-9);
  assert.equal(e.calls, 0);
  assert.equal(e.targetFps, 60);
  assert.equal(sanitizeBenchmarkEntry({ q: 'low' }), null);
  assert.equal(sanitizeBenchmarkEntry(null), null);
});

test('recordBenchmarkProfile is immutable and keeps last entry per tier', () => {
  const before = sanitizeBenchmarkProfiles(null);
  const after = recordBenchmarkProfile(before, { q: 'medium', ms: 16, fps: 62.5, calls: 200, targetFps: 60, at: 5 });
  assert.equal(before.medium, null, 'input untouched');
  assert.equal(after.medium.ms, 16);
  const again = recordBenchmarkProfile(after, { q: 'medium', ms: 10, fps: 100 });
  assert.equal(again.medium.ms, 10, 'latest measurement replaces per tier');
  assert.equal(again.low, null);
  assert.deepEqual(recordBenchmarkProfile(after, { q: 'nope', ms: 1 }), after, 'invalid entry returns sanitised copy unchanged');
});

test('recommendQuality reproduces the benchmark step-down/step-up rule', () => {
  assert.equal(recommendQuality({ q: 'high', ms: 25, fps: 40 }, 60), 'medium'); // <80% target
  assert.equal(recommendQuality({ q: 'medium', ms: 25, fps: 40 }, 60), 'low');
  assert.equal(recommendQuality({ q: 'low', ms: 25, fps: 40 }, 60), 'low');
  assert.equal(recommendQuality({ q: 'low', ms: 5, fps: 200 }, 60), 'medium'); // >150% target
  assert.equal(recommendQuality({ q: 'medium', ms: 5, fps: 200 }, 60), 'medium');
  assert.equal(recommendQuality({ q: 'high', ms: 10, fps: 100 }, 60), 'high');
  // Boundaries: exactly 80% is not below; exactly 150% is not above.
  assert.equal(recommendQuality({ q: 'high', ms: 20.8, fps: 48 }, 60), 'high');
  assert.equal(recommendQuality({ q: 'low', ms: 11.1, fps: 90 }, 60), 'low');
});

test('formatBenchmarkProfiles renders only recorded tiers', () => {
  assert.equal(formatBenchmarkProfiles(null), '');
  const p = recordBenchmarkProfile(null, { q: 'high', ms: 12.5, fps: 80 });
  assert.match(formatBenchmarkProfiles(p), /high 12\.50 ms \/ 80\.0 FPS/);
});

test('save migration sanitises benchmarkProfiles with empty defaults', () => {
  assert.deepEqual(migrateSave(null).benchmarkProfiles, { low: null, medium: null, high: null });
  const m = migrateSave({ benchmarkProfiles: { low: { q: 'low', ms: 30, fps: 33 } } });
  assert.equal(m.benchmarkProfiles.low.ms, 30);
  assert.equal(m.benchmarkProfiles.high, null);
});
