import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  INTERCHANGE_CROSSING,
  buildInterchangeGeometry,
  createInterchangePrototype,
  distanceToRamp,
  interchangeGeometryStats,
  rampSurfaceAt,
} from '../src/interchange.js';

test('interchange prototype is deterministic with four road-aligned curved ramps', () => {
  const prototype = createInterchangePrototype();
  assert.deepEqual(createInterchangePrototype(), prototype);
  assert.equal(prototype.ramps.length, 4);
  assert.equal(prototype.segments, 24);
  const endpoints = [
    [{ x: 720, z: 540 }, { x: 900, z: 720 }],
    [{ x: 900, z: 720 }, { x: 720, z: 900 }],
    [{ x: 720, z: 900 }, { x: 540, z: 720 }],
    [{ x: 540, z: 720 }, { x: 720, z: 540 }],
  ];
  prototype.ramps.forEach((ramp, index) => {
    assert.equal(ramp.points.length, 25);
    assert.deepEqual(ramp.points[0], endpoints[index][0]);
    assert.deepEqual(ramp.points.at(-1), endpoints[index][1]);
    assert.ok(ramp.length > 180 && ramp.length < 400, `ramp ${index} has a plausible length`);
    for (const p of ramp.points) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
  });
  assert.deepEqual(prototype.crossing, INTERCHANGE_CROSSING);
});

test('interchange ribbon geometry is finite, indexed, and has expected counts', () => {
  const prototype = createInterchangePrototype({ segments: 8 });
  const geometry = buildInterchangeGeometry(prototype);
  assert.equal(geometry.positions.length / 3, 4 * (8 + 1) * 2);
  assert.equal(geometry.indices.length / 3, 4 * 8 * 2);
  assert.ok(geometry.positions.every(Number.isFinite));
  assert.ok(geometry.indices.every((index) => Number.isInteger(index) && index >= 0 && index < geometry.positions.length / 3));
  const stats = interchangeGeometryStats(prototype);
  assert.equal(stats.ramps, 4);
  assert.equal(stats.vertices, 72);
  assert.equal(stats.triangles, 64);
  assert.ok(stats.centerlineLength > 0);
});

test('ramp surface lookup follows centerlines and rejects distant terrain', () => {
  const prototype = createInterchangePrototype();
  const ramp = prototype.ramps[0];
  for (const p of [ramp.points[0], ramp.points[12], ramp.points.at(-1)]) {
    assert.ok(distanceToRamp(p.x, p.z, ramp) < 1e-9);
    assert.equal(rampSurfaceAt(prototype, p.x, p.z).onRoad, true);
  }
  assert.equal(rampSurfaceAt(prototype, 1800, 1800).onRoad, false);
  assert.throws(() => createInterchangePrototype({ segments: 0 }), /positive integer/);
  assert.throws(() => createInterchangePrototype({ width: 0 }), /positive/);
});
