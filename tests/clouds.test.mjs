import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCloudPlacements, cloudCoverageForWeather, cloudWorldPosition, wrapAround, CLOUD_WRAP_M } from '../src/clouds.js';

test('clouds: placements deterministic per seed, differ across seeds, bounded', () => {
  const a = generateCloudPlacements(42, 40);
  const b = generateCloudPlacements(42, 40);
  const c = generateCloudPlacements(43, 40);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.length, 40);
  for (const p of a) {
    assert.ok(Math.abs(p.x) <= CLOUD_WRAP_M / 2 && Math.abs(p.z) <= CLOUD_WRAP_M / 2);
    assert.ok(p.y >= 110 && p.y <= 200 && p.scale >= 180 && p.scale <= 520);
  }
});

test('clouds: coverage follows weather state', () => {
  assert.ok(cloudCoverageForWeather('clear') > 0 && cloudCoverageForWeather('clear') < 0.6);
  assert.ok(cloudCoverageForWeather('storm') >= cloudCoverageForWeather('rain'));
  assert.ok(cloudCoverageForWeather('rain') > cloudCoverageForWeather('clear'));
  assert.equal(cloudCoverageForWeather('bogus'), cloudCoverageForWeather('clear'));
});

test('clouds: world positions drift with wind and wrap around the player', () => {
  const pl = { x: 0, z: 0, y: 150 };
  const p0 = cloudWorldPosition(pl, 1000, -500, 0);
  assert.equal(p0.x, 1000); assert.equal(p0.z, -500);
  const p1 = cloudWorldPosition(pl, 1000, -500, 10);
  assert.ok(p1.x > p0.x && p1.z > p0.z, 'drifts downwind');
  // Far-future drift stays within the wrap tile around the player.
  const p2 = cloudWorldPosition(pl, 1000, -500, 100000);
  assert.ok(Math.abs(p2.x - 1000) <= CLOUD_WRAP_M / 2 + 1e-6);
  assert.ok(Math.abs(p2.z + 500) <= CLOUD_WRAP_M / 2 + 1e-6);
  assert.equal(wrapAround(1000 + CLOUD_WRAP_M + 5, 1000), 1005);
});
