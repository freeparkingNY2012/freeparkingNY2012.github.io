import test from 'node:test';
import assert from 'node:assert/strict';

import { WorldGenerator } from '../../../src/world/world-gen.js';

function requiredDistance(world, prop) {
  const shoulderEdge = world.roadType.width * 0.5 + world.roadType.shoulderWidth;
  return shoulderEdge + world.getRoadsideClearance(prop.type);
}

test('roadside props satisfy their clearance along the road distance field', () => {
  const world = new WorldGenerator(1776);
  for (const segment of [-40, -14, -5, 0, 5, 10, 20, 40]) {
    for (const prop of world.getRoadsidePropsForSegment(segment, 24)) {
      const distance = world.getDistanceToRoad(prop.x, prop.z);
      assert.ok(
        distance + 1e-6 >= requiredDistance(world, prop),
        `${prop.type} at segment ${segment} is too close: ${distance} < ${requiredDistance(world, prop)}`,
      );
      assert.ok(Number.isFinite(prop.y), 'clearance adjustment must update terrain height');
    }
  }
});

test('light poles retain six metres of clearance beyond the shoulder', () => {
  const world = new WorldGenerator(1776);
  const shoulderEdge = world.roadType.width * 0.5 + world.roadType.shoulderWidth;
  const poles = [-4, -2, 0, 2, 4].flatMap((segment) =>
    world.getRoadsidePropsForSegment(segment, 24).filter((prop) => prop.type === 'pole'),
  );
  assert.ok(poles.length > 0);
  for (const pole of poles) {
    assert.ok(world.getDistanceToRoad(pole.x, pole.z) + 1e-6 >= shoulderEdge + 6);
  }
});

test('roadside generation remains deterministic after gradient adjustment', () => {
  const a = new WorldGenerator(1776).getRoadsidePropsForSegment(5, 24);
  const b = new WorldGenerator(1776).getRoadsidePropsForSegment(5, 24);
  assert.deepEqual(a, b);
});
