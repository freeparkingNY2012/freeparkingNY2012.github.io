// Tests for src/traffic/police.js (task 5.2.1.1). Requirements: WRL-0046, WRL-0047.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../../../src/rng.js';
import {
  createPatrolCar, stepPatrol, patrolOnRoad, patrolSpawnOk, patrolStartNodeNear,
} from '../../../src/traffic/police.js';
import { distanceToRoad, isOnRoad } from '../../../src/traffic.js';

test('patrol cars spawn on valid roads at lane offsets', () => {
  const rng = mulberry32(20240612);
  const car = createPatrolCar(1, rng, { i: 0, j: 0 }, { i: 2, j: 3 }, {});
  assert.equal(car.kind, 'police');
  assert.equal(car.state, 'patrol');
  assert.equal(car.route.length > 2, true);
  assert.ok(isOnRoad(car.x, car.z), `spawn off-road at ${car.x},${car.z}`);
  // Every waypoint is on a road lane (right-hand offset, not on the centreline edge).
  for (const p of car.route) {
    assert.ok(distanceToRoad(p.x, p.z) <= 3.2, `waypoint off-lane at ${p.x},${p.z}`);
  }
});

test('patrol routing follows the grid graph', () => {
  const rng = mulberry32(99);
  const car = createPatrolCar(2, rng, { i: -1, j: 0 }, { i: 2, j: -2 }, {});
  for (const node of car.routeNodes) {
    assert.ok(Number.isInteger(node.i) && Number.isInteger(node.j), 'route nodes are grid intersections');
  }
  // Consecutive route nodes are adjacent (Manhattan path) — the graph is unit-grid.
  for (let k = 1; k < car.routeNodes.length; k++) {
    const d = Math.abs(car.routeNodes[k].i - car.routeNodes[k - 1].i)
      + Math.abs(car.routeNodes[k].j - car.routeNodes[k - 1].j);
    assert.equal(d, 1, `non-adjacent route hop ${k}`);
  }
});

test('patrol cars drive within traffic rules: never above targetSpeed, stay on-road, complete route', () => {
  const rng = mulberry32(4242);
  const car = createPatrolCar(3, rng, { i: 0, j: 0 }, { i: 1, j: 1 }, { targetSpeed: 11 });
  const maxSpeed = car.targetSpeed;
  let steps = 0, maxSeen = 0;
  while (steps++ < 60 * 240) {
    const status = stepPatrol(car, 1 / 60, {});
    maxSeen = Math.max(maxSeen, car.speed);
    assert.ok(car.speed <= maxSpeed + 1e-9, `speed ${car.speed} exceeded patrol limit`);
    // Same off-road tolerance the game's route follower uses (cornering
    // through intersections legitimately exceeds lane-centred tolerance).
    assert.ok(isOnRoad(car.x, car.z, 8.5), `left the road at step ${steps}`);
    if (status === 'complete') break;
    assert.equal(status, 'driving', `unexpected status ${status} at step ${steps}`);
  }
  assert.equal(stepPatrol(car, 1 / 60, {}), 'complete');
  assert.ok(maxSeen > 1, 'patrol car actually moved');
});

test('patrol determinism: same seed, same route and spawn', () => {
  const a = createPatrolCar(4, mulberry32(7), { i: 0, j: 0 }, { i: 3, j: 2 }, {});
  const b = createPatrolCar(4, mulberry32(7), { i: 0, j: 0 }, { i: 3, j: 2 }, {});
  assert.deepEqual(a.route, b.route);
  assert.equal(a.x, b.x);
  assert.equal(a.z, b.z);
});

test('spawn acceptance follows the configured probability', () => {
  const rng = mulberry32(123);
  let accepted = 0;
  for (let i = 0; i < 200; i++) if (patrolSpawnOk(rng, 0.25)) accepted++;
  assert.ok(accepted > 20 && accepted < 80, `acceptance ${accepted} wildly off 0.25`);
  assert.equal(patrolSpawnOk(rng, 0), false);
  assert.equal(patrolSpawnOk(rng, 1), true);
  assert.throws(() => patrolSpawnOk(rng, NaN), TypeError);
});

test('input validation + node helper', () => {
  const rng = mulberry32(1);
  assert.throws(() => createPatrolCar(NaN, rng, { i: 0, j: 0 }, { i: 1, j: 0 }), TypeError);
  assert.throws(() => createPatrolCar(1, null, { i: 0, j: 0 }, { i: 1, j: 0 }), TypeError);
  assert.throws(() => stepPatrol({ kind: 'civilian' }, 1 / 60), TypeError);
  assert.deepEqual(patrolStartNodeNear(185, -95), { i: 1, j: -1 });
  const car = createPatrolCar(5, rng, { i: 0, j: 0 }, { i: 0, j: 1 });
  assert.equal(patrolOnRoad(car), true);
});
