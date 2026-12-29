/**
 * Police patrol behaviour (task 5.2.1.1, WRL-0046/0047).
 *
 * Scope (this task only): spawn on the road graph, route along the graph,
 * drive like ordinary traffic — including signal compliance when the
 * caller enables it. Explicit non-goal: no pursuit logic (5.2.2.1 owns
 * violation detection, pursuit and termination). The module is DOM-free;
 * the game loop (src/main.js) wires it up after the parallel PR #345
 * settles — until then this is policy + tests, nothing claims runtime
 * behaviour.
 */
'use strict';

import {
  planGridRoute, buildLaneRoute, headingBetween,
  advanceRouteFollower, nodeAtWorld, isOnRoad,
} from '../traffic.js';

/**
 * Build a patrol car on the road graph. `rng` must be the project's seeded
 * PRNG function. `startNode`/`goal` are grid nodes; when omitted, a start
 * near `origin` (world units) is picked and the goal is chosen by the
 * caller's rng via chooseRouteGoal-like logic supplied externally.
 */
export function createPatrolCar(id, rng, startNode, goal, opts = {}) {
  if (!Number.isFinite(id)) throw new TypeError('createPatrolCar: numeric id required');
  if (typeof rng !== 'function') throw new TypeError('createPatrolCar: seeded rng function required');
  if (!startNode || !goal) throw new TypeError('createPatrolCar: start and goal nodes required');
  const nodes = planGridRoute(startNode, goal, rng);
  const route = buildLaneRoute(nodes, rng() * 0.65);
  const targetSpeed = opts.targetSpeed ?? 12;
  return {
    id,
    kind: 'police',
    state: 'patrol',
    x: route[0].x,
    z: route[0].z,
    heading: headingBetween(route[0], route[1]),
    speed: opts.speed ?? targetSpeed,
    targetSpeed,
    route,
    waypointIndex: 1,
    routeNodes: nodes,
  };
}

/** Spawn acceptance for a candidate district — density-weighted like traffic. */
export function patrolSpawnOk(rng, acceptP = 0.5) {
  if (!Number.isFinite(acceptP)) throw new TypeError('patrolSpawnOk: acceptP must be finite');
  return rng() <= Math.max(0, Math.min(1, acceptP));
}

/**
 * One patrol tick. Delegates to the shared route follower so patrol cars
 * obey the same speed, bend and (when enabled) signal rules as traffic.
 * Returns the follower status ('driving' | 'complete' | 'off-route').
 * Never exceeds targetSpeed.
 */
export function stepPatrol(patrol, dt, options = {}) {
  if (!patrol || patrol.kind !== 'police') throw new TypeError('stepPatrol: not a patrol car');
  const status = advanceRouteFollower(patrol, dt, {
    signalsEnabled: options.signalsEnabled,
    signalSeed: options.signalSeed,
    signalTimeSec: options.signalTimeSec,
    obstacleSlow: options.obstacleSlow,
    agents: options.agents,
    yieldUnsignalized: options.yieldUnsignalized,
    lodDetail: options.lodDetail,
  });
  if (Number.isFinite(patrol.targetSpeed) && patrol.speed > patrol.targetSpeed) {
    patrol.speed = patrol.targetSpeed;
  }
  return status;
}

/** Is this patrol car currently on a valid road surface? */
export function patrolOnRoad(patrol, tolerance) {
  return isOnRoad(patrol.x, patrol.z, tolerance);
}

/** Grid node nearest to a world position (spawn helper). */
export function patrolStartNodeNear(x, z) {
  return nodeAtWorld(x, z);
}
