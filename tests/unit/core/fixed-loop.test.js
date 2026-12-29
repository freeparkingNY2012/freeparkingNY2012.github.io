import test from 'node:test';
import assert from 'node:assert/strict';
import { FixedTimestepLoop } from '../../../src/core/fixed-loop.js';

test('fixed loop preserves elapsed time across frame rates', () => {
  const a = new FixedTimestepLoop(1 / 120);
  const b = new FixedTimestepLoop(1 / 120);
  let aSteps = 0;
  let bSteps = 0;
  for (let i = 0; i < 60; i++) a.advance(1 / 60, () => { aSteps++; });
  for (let i = 0; i < 120; i++) b.advance(1 / 120, () => { bSteps++; });
  assert.equal(aSteps, 120);
  assert.equal(bSteps, 120);
  assert.ok(Math.abs(a.accumulator - b.accumulator) < 1e-9);
});

test('fixed loop catches up after a slow frame without losing real time', () => {
  const loop = new FixedTimestepLoop(1 / 120, { maxFrameDt: 0.25, maxSteps: 32 });
  let steps = 0;
  const result = loop.advance(0.2, () => { steps++; });
  assert.equal(steps, 24);
  assert.equal(result.steps, 24);
  assert.ok(result.remainder < 1 / 120);
});

test('fixed loop bounds work after a long stall and reports dropped time', () => {
  const loop = new FixedTimestepLoop(1 / 120, { maxFrameDt: 0.25, maxSteps: 4 });
  const result = loop.advance(1, () => {});
  assert.equal(result.steps, 4);
  assert.ok(result.droppedDt > 0);
  assert.equal(loop.accumulator, 0);
});
