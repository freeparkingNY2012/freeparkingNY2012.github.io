import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrafficSystem } from '../../../src/world/traffic.js';
import { createRoadGraph } from '../../../src/world/roadGraph.js';

function setup(seed = 'traffic-regression') {
  const graph = createRoadGraph({ seed });
  const traffic = createTrafficSystem(graph, 12);
  return { graph, traffic };
}

test('traffic spawning and recycling are deterministic for the same seed', () => {
  const first = setup();
  const second = setup();
  assert.deepEqual(first.traffic.cars, second.traffic.cars);
  for (let frame = 0; frame < 30; frame += 1) {
    // Keep the player far away so recycling, not collision, drives the result.
    const player = { x: 10000, z: 10000, speed: 0 };
    const a = first.traffic.update(1 / 60, player);
    const b = second.traffic.update(1 / 60, player);
    assert.equal(a, b);
    assert.deepEqual(first.traffic.cars, second.traffic.cars);
  }
});

test('traffic remains on the sampled road with its assigned lane offset', () => {
  const { graph, traffic } = setup('traffic-lanes');
  const player = { x: 10000, z: 10000, speed: 0 };
  for (let frame = 0; frame < 180; frame += 1) {
    traffic.update(1 / 60, player);
  }
  for (const car of traffic.cars) {
    const sample = graph.sample(car.z);
    assert.ok(Number.isFinite(car.x));
    assert.ok(Number.isFinite(car.y));
    assert.ok(Math.abs(car.x - (sample.x + sample.nx * car.laneOff)) < 1e-9);
    assert.equal(car.y, sample.y);
  }
});

test('a zero timestep does not advance traffic or trigger random recycling', () => {
  const { traffic } = setup('traffic-zero-dt');
  const before = JSON.stringify(traffic.cars);
  const hit = traffic.update(0, { x: 10000, z: 10000, speed: 0 });
  assert.equal(hit, false);
  assert.equal(JSON.stringify(traffic.cars), before);
});
