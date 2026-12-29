import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANE_CHANGE_OFFSET_M, advanceRouteFollower, laneOffsetForLane, shouldChangeLane, stepLaneOffset } from '../src/traffic.js';

test('shouldChangeLane overtakes when blocked, clear, fast, and away from intersections', () => {
  assert.equal(shouldChangeLane({ currentLane: 0, speed: 12, aheadBlocked: true, targetLaneClear: true, nearIntersection: false }), 1);
  assert.equal(shouldChangeLane({ currentLane: 1, speed: 12, aheadBlocked: false, targetLaneClear: true, nearIntersection: false }), 0);
  // Stays put near intersection, when slow, or when target lane is occupied.
  assert.equal(shouldChangeLane({ currentLane: 0, speed: 12, aheadBlocked: true, targetLaneClear: true, nearIntersection: true }), 0);
  assert.equal(shouldChangeLane({ currentLane: 0, speed: 2, aheadBlocked: true, targetLaneClear: true, nearIntersection: false }), 0);
  assert.equal(shouldChangeLane({ currentLane: 0, speed: 12, aheadBlocked: true, targetLaneClear: false, nearIntersection: false }), 0);
});

test('stepLaneOffset smoothly converges to the signed target lane offset without overshoot', () => {
  assert.equal(laneOffsetForLane(0), 0);
  assert.equal(laneOffsetForLane(1), -LANE_CHANGE_OFFSET_M);
  let off = 0;
  for (let i = 0; i < 40; i++) off = stepLaneOffset(off, 1, 0.1, 1.8);
  assert.equal(off, -LANE_CHANGE_OFFSET_M);
  for (let i = 0; i < 40; i++) off = stepLaneOffset(off, 0, 0.1, 1.8);
  assert.equal(off, 0);
  assert.ok(stepLaneOffset(0, 1, 0.1, 1.8) < 0);
  assert.ok(stepLaneOffset(0, 1, 0.1, 1.8) > -LANE_CHANGE_OFFSET_M);
});

test('route follower applies lane offset to its steering target', () => {
  const agent = {
    x: -3.1, z: 0, heading: 0, speed: 10, targetSpeed: 10,
    route: [{ x: -3.1, z: 0 }, { x: -3.1, z: 180 }, { x: -3.1, z: 360 }],
    waypointIndex: 1, lane: 1, laneTarget: 1, laneOffset: 0,
  };
  const result = advanceRouteFollower(agent, 0.25, { laneChanges: true });
  assert.equal(result, 'driving');
  assert.ok(agent.laneOffset < 0);
  assert.ok(agent.x > -3.1, 'passing lane should move toward the road centre');
  assert.ok(Number.isFinite(agent.x) && Number.isFinite(agent.z));
});
