import test from 'node:test';
import assert from 'node:assert/strict';

import { computeTrafficDensity, computeSpawnInterval } from '../../../src/world/population.js';

test('traffic density scales with quality tier and peaks at rush hour', () => {
  const low = computeTrafficDensity({ hour: 12, biome: 'urban', tier: 'low' }).count;
  const ultra = computeTrafficDensity({ hour: 12, biome: 'urban', tier: 'ultra' }).count;
  assert.ok(ultra > low);

  const midday = computeTrafficDensity({ hour: 12, biome: 'urban', tier: 'high' }).count;
  const rush = computeTrafficDensity({ hour: 8, biome: 'urban', tier: 'high' }).count;
  assert.ok(rush > midday);
});

test('rural/desert biomes reduce density vs urban', () => {
  const urban = computeTrafficDensity({ hour: 8, biome: 'urban', tier: 'high' }).count;
  const desert = computeTrafficDensity({ hour: 8, biome: 'desert', tier: 'high' }).count;
  assert.ok(desert < urban);
});

test('spawn interval is infinite once target density is reached', () => {
  assert.equal(computeSpawnInterval(40, 40), Infinity);
  assert.ok(Number.isFinite(computeSpawnInterval(10, 40)));
});
