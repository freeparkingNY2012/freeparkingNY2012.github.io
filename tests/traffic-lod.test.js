import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  trafficLodAt, trafficLodStep, trafficPopulationBudget, assignTrafficLod, sanitizeTrafficQuality,
} from '../src/trafficLod.js';

test('traffic LOD near vehicles are full fidelity and distant vehicles are reduced', () => {
  const near = trafficLodAt(0, 'high');
  const far = trafficLodAt(10000, 'high');
  assert.equal(near.level, 'near');
  assert.equal(near.updateHz, 60);
  assert.equal(near.detail, 1);
  assert.equal(far.level, 'far');
  assert.ok(far.updateHz < near.updateHz);
  assert.ok(far.detail < near.detail);
  const mid = trafficLodAt(300, 'high');
  assert.equal(mid.level, 'mid');
  assert.ok(mid.updateHz < 60 && mid.updateHz > far.updateHz);
  assert.ok(mid.detail < 1 && mid.detail > far.detail);
  assert.equal(trafficLodAt(-10, 'low').level, 'near');
  assert.equal(trafficLodAt(NaN, 'low').level, 'far');
});

test('population budgets respect tier caps and density without negative values', () => {
  assert.equal(sanitizeTrafficQuality('high'), 'high');
  assert.equal(sanitizeTrafficQuality('not-a-tier'), 'medium');
  for (const quality of ['high', 'medium', 'low']) {
    const cap = { high: 24, medium: 16, low: 10 }[quality];
    let previous = 0;
    for (const density of [0, 0.25, 0.6, 1]) {
      const budget = trafficPopulationBudget(quality, density);
      assert.ok(Number.isInteger(budget) && budget >= 1 && budget <= cap);
      assert.ok(budget >= previous, `${quality} budget is density-monotonic`);
      previous = budget;
    }
  }
  assert.equal(trafficPopulationBudget('low', -10), trafficPopulationBudget('low', 0));
  assert.equal(trafficPopulationBudget('low', 10), 10);
});

test('assignment selects nearest entities within budget with deterministic ties', () => {
  const entities = [
    { id: 4, x: 100, z: 0, active: true },
    { id: 2, x: 10, z: 0, active: true },
    { id: 1, x: 10, z: 0, active: true },
    { id: 3, x: 50, z: 0, active: false },
  ];
  const assignments = assignTrafficLod(entities, { x: 0, z: 0 }, 'low', 1);
  assert.equal(assignments.filter(a => a.selected).length, 3);
  assert.deepEqual(assignments.filter(a => a.selected).map(a => a.id), [1, 2, 4]);
  assert.equal(assignments.find(a => a.id === 3).selected, false);
  assert.deepEqual(assignTrafficLod(entities, { x: 0, z: 0 }, 'low', 1), assignments);
  assert.equal(assignTrafficLod(null, { x: 0, z: 0 }).length, 0);
});

test('LOD accumulator preserves frame time and caps catch-up steps', () => {
  const near = trafficLodStep({}, 0, 1 / 60, 'high');
  assert.equal(near.shouldUpdate, true);
  assert.equal(near.dt, 1 / 60);
  let state = { lodAccumulator: 0 };
  let updated = null;
  for (let i = 0; i < 10 && !updated; i++) {
    const step = trafficLodStep(state, 10000, 1 / 60, 'high');
    state = { lodAccumulator: step.accumulator };
    if (step.shouldUpdate) updated = step;
  }
  assert.ok(updated, 'distant vehicle eventually updates at its reduced rate');
  assert.ok(updated.dt > 0 && updated.dt <= 0.2);
  const caughtUp = trafficLodStep({}, 10000, 10, 'low');
  assert.equal(caughtUp.shouldUpdate, true);
  assert.equal(caughtUp.dt, 0.2);
  assert.equal(caughtUp.accumulator, 0);
});

test('shipped traffic loop uses the pure LOD step and population budget', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(source, /trafficLodStep\(t, distance, dt, quality\)/);
  assert.match(source, /trafficPopulationBudget\(quality, settings\.trafficDensity\)/);
  assert.match(source, /syncTrafficPopulation\(\)/);
  assert.match(source, /renderEvery/);
});
