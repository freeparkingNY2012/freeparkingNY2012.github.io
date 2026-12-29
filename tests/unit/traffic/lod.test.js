// Tests for src/traffic/lod.js (task 5.1.4.1). Requirements: WRL-0048, PERF-0016.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as LOD from '../../../src/traffic/lod.js';

const mk = (id, x, z) => ({ id, x, z });

test('normalizeTier falls back to high for unknown/missing tiers', () => {
  assert.equal(LOD.normalizeTier('low'), 'low');
  assert.equal(LOD.normalizeTier('MEDIUM'), 'medium');
  assert.equal(LOD.normalizeTier('ultra'), 'ultra');
  assert.equal(LOD.normalizeTier('potato'), 'high');
  assert.equal(LOD.normalizeTier(undefined), 'high');
  assert.equal(LOD.normalizeTier(null), 'high');
  assert.equal(LOD.tierBudget('nope'), LOD.tierBudget('high'));
});

test('acceptance 1: near vehicles update at full fidelity', () => {
  const budget = LOD.tierBudget('high');
  const near = mk(7, budget.fullDistance - 1, 0);
  const d = LOD.lodDecision(near, 0, 0, 'high', 0);
  assert.equal(d.detail, 0);
  assert.equal(d.shouldUpdate, true);
  const plan = LOD.lodPlan([near], 0, 0, 'high', 3);
  assert.equal(plan.summary.full, 1);
  assert.equal(plan.summary.active, 1);
});

test('acceptance 2: distant vehicles update at reduced fidelity, staggered', () => {
  const budget = LOD.tierBudget('low'); // updateEvery = 4
  const mid = mk(3, (budget.fullDistance + budget.farDistance) / 2, 0);
  const d = LOD.lodDecision(mid, 0, 0, 'low', 0);
  assert.equal(d.detail, 1);
  // Deterministic stagger: id 3 (slot 3) updates on frames 3, 7, 11, ...
  const frames = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const updating = frames.filter((f) => LOD.lodDecision(mid, 0, 0, 'low', f).shouldUpdate);
  assert.deepEqual(updating, [3, 7, 11]);
  // Same inputs always produce the same decision.
  assert.deepEqual(LOD.lodDecision(mid, 0, 0, 'low', 5), LOD.lodDecision(mid, 0, 0, 'low', 5));
  // Full-distance boundary is inclusive; far boundary is inclusive.
  assert.equal(LOD.lodDecision(mk(1, budget.fullDistance, 0), 0, 0, 'low', 4).detail, 0);
  assert.equal(LOD.lodDecision(mk(1, budget.farDistance, 0), 0, 0, 'low', 4).detail, 1);
  assert.equal(LOD.lodDecision(mk(1, budget.farDistance + 0.01, 0), 0, 0, 'low', 4).detail, 2);
});

test('acceptance 3: population respects the budget, nearest kept', () => {
  const tier = 'low'; // budget 4
  const vehicles = [];
  for (let i = 0; i < 10; i++) vehicles.push(mk(i + 1, 20 + i * 10, 0));
  const plan = LOD.lodPlan(vehicles, 0, 0, tier, 0);
  assert.equal(plan.summary.active, 4); // capped at maxActive
  assert.equal(plan.summary.total, 10);
  const activeIds = plan.decisions.filter((d) => d.detail <= 1).map((d) => d.vehicle.id);
  assert.deepEqual(activeIds, [1, 2, 3, 4]); // nearest first
  // Everyone beyond the budget is culled with updates disabled.
  for (const d of plan.decisions) {
    if (d.detail === 2) assert.equal(d.shouldUpdate, false);
  }
  // Decisions are sorted by distance.
  for (let i = 1; i < plan.decisions.length; i++) {
    assert.ok(plan.decisions[i].distance >= plan.decisions[i - 1].distance);
  }
  // Summary adds up.
  assert.equal(plan.summary.full + plan.summary.reduced + plan.summary.culled, plan.summary.total);
});

test('planTrafficLod edge cases: empty list, invalid coordinates throw, no mutation', () => {
  const empty = LOD.lodPlan([], 0, 0, 'ultra', 0);
  assert.equal(empty.summary.total, 0);
  assert.equal(empty.summary.active, 0);
  assert.throws(() => LOD.lodDecision(mk(1, 0, 0), NaN, 0, 'high', 0), TypeError);
  assert.throws(() => LOD.lodPlan(null, 0, 0, 'high', 0), TypeError);
  const input = [mk(9, 5, 5), mk(1, 10, 10)];
  const snapshot = JSON.stringify(input);
  LOD.lodPlan(input, 0, 0, 'low', 0);
  assert.equal(JSON.stringify(input), snapshot); // inputs untouched
});

test('culled agents beyond far distance are never simulated', () => {
  const plan = LOD.lodPlan([mk(1, 10000, 0)], 0, 0, 'ultra', 0);
  assert.equal(plan.summary.culled, 1);
  assert.equal(plan.decisions[0].shouldUpdate, false);
});
