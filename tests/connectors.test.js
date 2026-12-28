import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCurvedConnector } from '../src/js/connectors.js';

test('curved connector preserves endpoints, samples, and finite length', () => {
  const curve = makeCurvedConnector(
    { x: 0, z: 0 }, { x: 100, z: 50 },
    { startTangent: { x: 1, z: 0 }, endTangent: { x: 0, z: 1 }, bend: 0.12, segments: 8 },
  );
  assert.equal(curve.points.length, 9);
  assert.deepEqual(curve.points[0], { x: 0, z: 0 });
  assert.deepEqual(curve.points.at(-1), { x: 100, z: 50 });
  assert.ok(curve.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z)));
  assert.ok(curve.length > Math.hypot(100, 50));
  assert.deepEqual(makeCurvedConnector(
    { x: 0, z: 0 }, { x: 100, z: 50 },
    { startTangent: { x: 1, z: 0 }, endTangent: { x: 0, z: 1 }, bend: 0.12, segments: 8 },
  ), curve);
});

test('curved connector rejects degenerate or invalid input', () => {
  assert.throws(() => makeCurvedConnector({ x: 0, z: 0 }, { x: 0, z: 0 }), /distinct/);
  assert.throws(() => makeCurvedConnector({ x: 0, z: 0 }, { x: 10, z: 0 }, { segments: 0 }), /positive integer/);
  assert.throws(() => makeCurvedConnector({ x: NaN, z: 0 }, { x: 10, z: 0 }), /finite/);
});
