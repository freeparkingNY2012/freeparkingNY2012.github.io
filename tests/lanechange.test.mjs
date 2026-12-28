import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANE_CHANGE_OFFSET_M, shouldChangeLane, stepLaneOffset } from '../src/traffic.js';

test('shouldChangeLane overtakes when blocked, clear, fast, and away from intersections', () => {
  assert.equal(shouldChangeLane({ currentLane: 0, speed: 12, aheadBlocked: true, targetLaneClear: true, nearIntersection: false }), 1);
  assert.equal(shouldChangeLane({ currentLane: 1, speed: 12, aheadBlocked: false, targetLaneClear: true, nearIntersection: false }), 0);
  // Stays put near intersection, when slow, or when target lane is occupied.
  assert.equal(shouldChangeLane({ currentLane: 0, speed: 12, aheadBlocked: true, targetLaneClear: true, nearIntersection: true }), 0);
  assert.equal(shouldChangeLane({ currentLane: 0, speed: 2, aheadBlocked: true, targetLaneClear: true, nearIntersection: false }), 0);
  assert.equal(shouldChangeLane({ currentLane: 0, speed: 12, aheadBlocked: true, targetLaneClear: false, nearIntersection: false }), 0);
});

test('stepLaneOffset smoothly converges to the target lane offset without overshoot', () => {
  let off = 0;
  for (let i = 0; i < 40; i++) off = stepLaneOffset(off, 1, 0.1, 1.8);
  assert.equal(off, LANE_CHANGE_OFFSET_M);
  for (let i = 0; i < 40; i++) off = stepLaneOffset(off, 0, 0.1, 1.8);
  assert.equal(off, 0);
  assert.ok(stepLaneOffset(0, 1, 0.1, 1.8) > 0);
  assert.ok(stepLaneOffset(0, 1, 0.1, 1.8) < LANE_CHANGE_OFFSET_M);
});
