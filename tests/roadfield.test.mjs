import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gridRoadField, gridRoadHalfWidth, clearOfRoad, isScatterPositionClear, ROADSIDE_CLEARANCE, SCATTER_FOOTPRINT_MARGIN } from '../src/roadField.js';

test('grid field matches the rendered local and highway pavement widths', () => {
  // Local road at x=180 is 11.2 m wide; highway at x=0 is 21 m wide.
  assert.equal(gridRoadField(185.5, 30).onRoad, true);
  assert.equal(gridRoadField(185.7, 30).onRoad, false);
  assert.equal(gridRoadField(185.7, 30).shoulder, true);
  assert.equal(gridRoadField(188.6, 30).shoulder, true);
  assert.equal(gridRoadField(188.7, 30).shoulder, false);
  assert.equal(gridRoadField(9.1, 30).onRoad, true);
  assert.equal(gridRoadField(10.4, 30).onRoad, true);
  assert.equal(gridRoadField(10.6, 30).onRoad, false);
  assert.equal(gridRoadField(10.6, 30).shoulder, true);
  assert.equal(gridRoadHalfWidth(-720), 10.5);
  assert.equal(gridRoadHalfWidth(180), 5.6);
});

test('junction surface is the union of both roads, not just the nearest centreline', () => {
  const junction = gridRoadField(181, 181);
  assert.equal(junction.onRoad, true);
  assert.equal(junction.halfWidthAtPoint, 5.6);
  const outside = gridRoadField(190, 190);
  assert.equal(outside.onRoad, false);
  assert.equal(outside.shoulder, false);
  assert.ok(outside.edgeDistance > 3);
});

test('gradient eviction clears pavement and does not mutate its input', () => {
  const points = [
    { x: 0, z: 0 },
    { x: 180, z: 180 },
    { x: 0, z: 30 },
    { x: 190, z: 30 },
  ];
  for (const point of points) {
    const before = { ...point };
    const cleared = clearOfRoad(point, ROADSIDE_CLEARANCE.light);
    assert.ok(cleared, `could not clear ${JSON.stringify(point)}`);
    assert.deepEqual(point, before);
    assert.ok(gridRoadField(cleared.x, cleared.z).edgeDistance >= ROADSIDE_CLEARANCE.light);
  }
});

test('field and eviction reject non-finite or invalid input safely', () => {
  assert.equal(gridRoadField(NaN, 0).onRoad, false);
  assert.equal(gridRoadField(NaN, 0).edgeDistance, Infinity);
  assert.equal(clearOfRoad({ x: NaN, z: 0 }, 9), null);
  assert.equal(clearOfRoad({ x: 0, z: 0 }, -1), null);
  assert.equal(isScatterPositionClear(NaN, 0, 13, 4), false);
  assert.equal(isScatterPositionClear(90, 90, 13, -1), false);
});

test('scatter clearance includes the complete building footprint', () => {
  // Measured from the v0.1.24 city chunk: this centre passed the old 13 m
  // centreline test, but its 23.18 m x 12.99 m building reached the highway.
  const x = 18.296724250540137, z = 75.51959875971079;
  const radius = Math.hypot(23.175234207180758, 12.994254852664383) / 2;
  assert.equal(isScatterPositionClear(x, z, 13, radius), false);
  const cleared = clearOfRoad({ x, z }, radius + SCATTER_FOOTPRINT_MARGIN);
  assert.ok(cleared, 'the measured building position should have a safe nearby position');
  assert.equal(isScatterPositionClear(cleared.x, cleared.z, 13, radius), true);
});

test('deterministic cell-centre fallbacks clear every shipped scatter size', () => {
  const radii = [0, 1.9, 3.04, 4.08, Math.hypot(24, 24) / 2];
  for (const radius of radii) {
    for (const [x, z] of [[90, 90], [270, 90], [90, 270], [270, 270]]) {
      assert.equal(isScatterPositionClear(x, z, 15, radius), true, `radius ${radius} at ${x},${z}`);
    }
  }
});
