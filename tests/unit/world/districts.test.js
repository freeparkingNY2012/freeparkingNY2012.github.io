import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySettlement,
  generateDistricts,
  generateBuildings,
  generateDistrictsOnly,
  validateDistricts,
  DISTRICT_TYPES,
} from '../../../src/world/districts.js';
import { createRoadGraph } from '../../../src/world/roadGraph.js';
import { createTerrain } from '../../../src/world/terrain.js';

const options = (extra = {}) => ({
  seed: 'district-test-seed',
  bounds: { minX: -360, maxX: 360, minZ: -360, maxZ: 360 },
  districtSize: 180,
  density: 0.35,
  maxBuildingsPerDistrict: 12,
  ...extra,
});

test('districts and buildings are deterministic per seed with independent streams', () => {
  const first = generateDistricts(options());
  const second = generateDistricts(options());
  assert.deepEqual(first, second);
  assert.ok(first.districts.length > 1);
  assert.ok(first.buildings.length > 0);
  assert.notDeepEqual(first, generateDistricts(options({ seed: 'another-district-seed' })));
  assert.deepEqual(generateBuildings(options()), first.buildings);
  assert.deepEqual(generateDistrictsOnly(options()), first.districts);
});

test('settlement zoning follows supplied terrain context and supported types', () => {
  const contextAt = ({ x }) => x < -100 ? 'city' : x < 0 ? 'town' : x < 100 ? 'suburban' : 'rural';
  const result = generateDistricts(options({ contextAt }));
  assert.ok(result.districts.some((district) => district.type === 'city'));
  assert.ok(result.districts.some((district) => district.type === 'town'));
  assert.ok(result.districts.some((district) => district.type === 'suburban'));
  assert.ok(result.districts.some((district) => district.type === 'rural'));
  for (const district of result.districts) {
    assert.ok(DISTRICT_TYPES.includes(district.type));
    assert.equal(district.settlementType, district.type);
    assert.equal(district.center.x, (district.bounds.minX + district.bounds.maxX) / 2);
  }
  assert.equal(classifySettlement({ distance: 10, slope: 0.8, noise: 1 }), 'rural');
  assert.equal(classifySettlement({ distance: 10, slope: 0, noise: 1 }), 'city');
});

test('building footprints stay outside road corridors with conservative clearance', () => {
  const world = {
    heightAt: () => 3,
    normalAt: () => ({ y: 1 }),
    roadDistanceAt(x) { return Math.abs(x) - 12; },
  };
  const result = generateDistricts(options({ world, contextAt: () => 'city', density: 0.8, maxBuildingsPerDistrict: 20 }));
  assert.ok(result.buildings.length > 0);
  for (const building of result.buildings) {
    const radius = Math.hypot(building.width, building.depth) / 2;
    assert.ok(world.roadDistanceAt(building.x, building.z) >= radius + result.clearance - 1e-9, building.id);
    assert.equal(building.footprint.length, 4);
    for (const point of building.footprint) {
      assert.ok(Number.isFinite(point.x) && Number.isFinite(point.z));
      assert.ok(world.roadDistanceAt(point.x) >= result.clearance - 1e-9, `${building.id} footprint touches road`);
    }
  }
  assert.equal(validateDistricts(result, { world }).valid, true);
  const blocked = structuredClone(result);
  blocked.buildings[0].x = 0;
  assert.equal(validateDistricts(blocked, { world }).valid, false);
  assert.ok(validateDistricts(blocked, { world }).errors.some((error) => /road clearance/.test(error)));
});

test('density controls change counts predictably and pure roadGraph/terrain inputs work', () => {
  const roadGraph = createRoadGraph('district-road-graph');
  const terrain = createTerrain(roadGraph);
  const low = generateDistricts(options({ roadGraph, terrain, density: 0.1, maxBuildingsPerDistrict: 8 }));
  const high = generateDistricts(options({ roadGraph, terrain, density: 0.8, maxBuildingsPerDistrict: 8 }));
  assert.ok(high.buildings.length >= low.buildings.length);
  assert.ok(low.buildings.length > 0);
  assert.equal(validateDistricts(low, { roadGraph }).valid, true);
});

test('validation rejects malformed geometry and invalid configuration is explicit', () => {
  const result = generateDistricts(options({ maxBuildingsPerDistrict: 2 }));
  const bad = structuredClone(result);
  bad.buildings[0].x = Number.NaN;
  assert.equal(validateDistricts(bad).valid, false);
  assert.ok(validateDistricts(bad).errors.some((error) => /non-finite/.test(error)));
  assert.throws(() => generateDistricts(options({ districtSize: 0 })), /positive/);
  assert.throws(() => generateDistricts(options({ clearance: -1 })), /non-negative/);
  assert.throws(() => generateDistricts(options({ bounds: { minX: 2, maxX: 1, minZ: 0, maxZ: 1 } })), /positive area/);
});
