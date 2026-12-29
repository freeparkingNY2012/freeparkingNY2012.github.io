// Tests for src/postfx.js (task 5.5.2.1, VIS-008). Requirements: a
// quality-tiered post-processing chain prototype whose plan is pure and
// deterministic, with bloom/SMAA gated per tier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSTFX_PLANS, postfxPlan } from '../../src/postfx.js';

test('plans are defined for every quality tier', () => {
  for (const q of ['high', 'medium', 'low']) {
    assert.ok(POSTFX_PLANS[q], `plan for ${q}`);
    assert.equal(typeof POSTFX_PLANS[q].enabled, 'boolean');
    assert.equal(typeof POSTFX_PLANS[q].smaa, 'boolean');
  }
});

test('high and medium enable post-processing with bloom + SMAA', () => {
  for (const q of ['high', 'medium']) {
    const p = postfxPlan(q);
    assert.equal(p.enabled, true);
    assert.equal(p.smaa, true);
    assert.ok(p.bloom, `bloom plan for ${q}`);
    assert.ok(p.bloom.strength > 0 && p.bloom.strength <= 1, `bloom strength for ${q}`);
    assert.ok(p.bloom.radius >= 0 && p.bloom.radius <= 1, `bloom radius for ${q}`);
    assert.ok(p.bloom.threshold >= 0 && p.bloom.threshold <= 1, `bloom threshold for ${q}`);
  }
});

test('low disables the chain', () => {
  const p = postfxPlan('low');
  assert.equal(p.enabled, false);
  assert.equal(p.bloom, null);
  assert.equal(p.smaa, false);
});

test('unknown tier falls back to the disabled plan', () => {
  const p = postfxPlan('bogus');
  assert.equal(p.enabled, false);
  assert.equal(p.bloom, null);
});

test('postfxPlan returns a fresh copy (mutations do not leak)', () => {
  const a = postfxPlan('high');
  const b = postfxPlan('high');
  assert.deepEqual(a, b);
  a.bloom.strength = 999;
  a.enabled = false;
  const c = postfxPlan('high');
  assert.notEqual(c.bloom.strength, 999);
  assert.equal(c.enabled, true);
});

test('high-tier bloom is stronger than medium-tier', () => {
  assert.ok(postfxPlan('high').bloom.strength >= postfxPlan('medium').bloom.strength);
});
