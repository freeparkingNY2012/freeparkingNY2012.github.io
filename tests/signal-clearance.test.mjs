import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signalHeadPlacements, signalLampPlacements, signalCornerOffset, SIGNAL_CORNER_OFFSET } from '../src/traffic.js';
import { gridRoadField, ROADSIDE_CLEARANCE } from '../src/roadField.js';

test('signal corner offset preserves local layout and clears wide roads', () => {
  assert.equal(signalCornerOffset({ i: 1, j: 2 }), SIGNAL_CORNER_OFFSET);
  assert.equal(signalCornerOffset({ i: 0, j: 0 }), 11.5); // 10.5 m highway half-width + 1 m
  assert.equal(signalCornerOffset({ i: 0, j: 1 }), 11.5); // mixed highway/local junction
});

test('signal heads and their lamps remain off pavement at a grid of junctions', () => {
  let headsChecked = 0;
  let lampsChecked = 0;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const node = { i, j };
    for (const head of signalHeadPlacements(node)) {
      const field = gridRoadField(head.x, head.z);
      assert.ok(field.edgeDistance >= ROADSIDE_CLEARANCE.signal - 1e-8,
        `head on pavement at ${JSON.stringify(node)} ${head.axis}:${head.dir}: edge=${field.edgeDistance}`);
      headsChecked++;
    }
    for (const lamp of signalLampPlacements(node)) {
      const field = gridRoadField(lamp.x, lamp.z);
      // Lamps are 0.18 m proud of the head toward its facing direction.
      assert.ok(field.edgeDistance >= ROADSIDE_CLEARANCE.signal - 0.18 - 1e-8,
        `lamp on pavement at ${JSON.stringify(node)} ${lamp.color}: edge=${field.edgeDistance}`);
      lampsChecked++;
    }
  }
  assert.equal(headsChecked, 324);
  assert.equal(lampsChecked, 972);
});
