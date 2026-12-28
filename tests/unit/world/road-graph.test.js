import test from 'node:test';
import assert from 'node:assert/strict';

import { buildGridRoadNetwork } from '../../../src/world/road-graph.js';

test('RoadGraph routes between connected intersections', () => {
  const g = buildGridRoadNetwork(3, 3, 100);
  const route = g.findRoute('n_0_0', 'n_2_2');
  assert.ok(Array.isArray(route));
  assert.equal(route[0], 'n_0_0');
  assert.equal(route[route.length - 1], 'n_2_2');
  assert.equal(route.length, 5); // Manhattan distance 4 + start node
});

test('RoadGraph returns null for missing nodes', () => {
  const g = buildGridRoadNetwork(2, 2, 100);
  assert.equal(g.findRoute('n_0_0', 'missing'), null);
});
