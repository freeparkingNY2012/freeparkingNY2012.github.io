// DRIVE AMERICA — tests/lanes.test.mjs
// Lane following and lane changes (SPEC §5.1.2.1, issue #292).
import { DA } from './_setup.mjs';

// Straight 2-lane arterial along +x: width 16 -> lane width 8, offsets ±4.
const ROAD_2L = {
  id: 0,
  points: [[0, 0, 0], [100, 0, 0]],
  width: 16,
  speedLimit: 45,
  surface: { type: 'arterial', speedLimit: 45, width: 16 },
};

export const tests = [
  ['Lanes: lanesForSurface returns configured counts', () => {
    if (DA.lanes.lanesForSurface('highway') !== 3) throw new Error('highway lanes wrong');
    if (DA.lanes.lanesForSurface('arterial') !== 2) throw new Error('arterial lanes wrong');
    if (DA.lanes.lanesForSurface('local') !== 1) throw new Error('local lanes wrong');
    const custom = DA.lanes.lanesForSurface('highway', { lanes: { highway: 4 } });
    if (custom !== 4) throw new Error('custom lane count not honored: ' + custom);
  }],
  ['Lanes: clampLane keeps index in range', () => {
    if (DA.lanes.clampLane(-1, 2) !== 0) throw new Error('clampLane below 0');
    if (DA.lanes.clampLane(2, 2) !== 1) throw new Error('clampLane above max');
    if (DA.lanes.clampLane(1, 2) !== 1) throw new Error('clampLane in range');
  }],
  ['Lanes: laneOffset centers lanes on the centerline', () => {
    const off0 = DA.lanes.laneOffset(0, 2, 16);
    const off1 = DA.lanes.laneOffset(1, 2, 16);
    if (Math.abs(off0 + 4) > 1e-9 || Math.abs(off1 - 4) > 1e-9) throw new Error('2-lane offsets wrong: ' + off0 + ',' + off1);
    const c = DA.lanes.laneOffset(0, 1, 16);
    if (Math.abs(c) > 1e-9) throw new Error('single-lane offset should be 0');
  }],
  ['Lanes: frameAt gives unit tangent and left normal', () => {
    const f = DA.lanes.frameAt(ROAD_2L.points, 0.5);
    if (Math.abs(f.tx - 1) > 1e-9 || Math.abs(f.tz) > 1e-9) throw new Error('tangent wrong: ' + JSON.stringify(f));
    if (Math.abs(f.nx) > 1e-9 || Math.abs(f.nz - 1) > 1e-9) throw new Error('normal wrong: ' + JSON.stringify(f));
    const m = Math.hypot(f.nx, f.nz);
    if (Math.abs(m - 1) > 1e-9) throw new Error('normal not unit');
  }],
  ['Lanes: laneTarget offsets the vehicle into its lane', () => {
    const l0 = DA.lanes.laneTarget(ROAD_2L.points, 0.5, 0, 2, 16);
    const l1 = DA.lanes.laneTarget(ROAD_2L.points, 0.5, 1, 2, 16);
    if (Math.abs(l0.x - 50) > 1e-9 || Math.abs(l0.z + 4) > 1e-9) throw new Error('lane0 target wrong: ' + JSON.stringify(l0));
    if (Math.abs(l1.x - 50) > 1e-9 || Math.abs(l1.z - 4) > 1e-9) throw new Error('lane1 target wrong: ' + JSON.stringify(l1));
  }],
  ['Lanes: speeds respect road limits', () => {
    if (DA.lanes.limitSpeed(60, ROAD_2L) !== 45) throw new Error('speed not clamped to limit');
    if (DA.lanes.limitSpeed(30, ROAD_2L) !== 30) throw new Error('under-limit speed should pass');
    const scaled = DA.lanes.limitSpeed(60, ROAD_2L, { speedLimitScale: 0.5 });
    if (Math.abs(scaled - 22.5) > 1e-9) throw new Error('scaled limit wrong: ' + scaled);
  }],
  ['Lanes: vehicles hold their lane on a single-lane road', () => {
    const f = DA.lanes.createLaneFollower();
    const d = f.decide({ currentLane: 0, lanes: 1, myDistance: 50, mySpeed: 20, neighbors: [] });
    if (d.change) throw new Error('should not change lane on single-lane road');
    if (f.getLane() !== 0) throw new Error('lane should remain 0');
  }],
  ['Lanes: lane change occurs only when the target lane is clear', () => {
    // clear target lane (no neighbors) -> change
    const clear = DA.lanes.planLaneChange({ currentLane: 0, lanes: 2, myDistance: 50, mySpeed: 20, neighbors: [] });
    if (!clear.change || clear.toLane !== 1) throw new Error('expected clear change: ' + JSON.stringify(clear));
    // neighbor ahead in the target lane -> blocked
    const blocked = DA.lanes.planLaneChange({
      currentLane: 0, lanes: 2, myDistance: 50, mySpeed: 20,
      neighbors: [{ distance: 60, lane: 1, speed: 20 }],
    });
    if (blocked.change) throw new Error('should be blocked by ahead neighbor: ' + JSON.stringify(blocked));
    // neighbor far ahead beyond lookahead -> clear
    const farAhead = DA.lanes.planLaneChange({
      currentLane: 0, lanes: 2, myDistance: 50, mySpeed: 20,
      neighbors: [{ distance: 100, lane: 1, speed: 20 }],
    });
    if (!farAhead.change) throw new Error('far-ahead neighbor should not block');
    // neighbor behind beyond lookbehind -> clear
    const farBehind = DA.lanes.planLaneChange({
      currentLane: 0, lanes: 2, myDistance: 50, mySpeed: 20,
      neighbors: [{ distance: 20, lane: 1, speed: 20 }],
    });
    if (!farBehind.change) throw new Error('far-behind neighbor should not block');
  }],
  ['Lanes: lane changes suppressed at very low speed', () => {
    const d = DA.lanes.planLaneChange({ currentLane: 0, lanes: 2, myDistance: 50, mySpeed: 1, neighbors: [] });
    if (d.change) throw new Error('low-speed change should be suppressed');
  }],
  ['Lanes: lane follower moves lane only on a safe decision', () => {
    const f = DA.lanes.createLaneFollower();
    f.setLane(0, 2);
    const blocked = f.decide({ currentLane: 0, lanes: 2, myDistance: 50, mySpeed: 20, neighbors: [{ distance: 55, lane: 1, speed: 20 }] });
    if (blocked.change || f.getLane() !== 0) throw new Error('follower should hold lane when blocked');
    const clear = f.decide({ currentLane: 0, lanes: 2, myDistance: 50, mySpeed: 20, neighbors: [] });
    if (!clear.change || f.getLane() !== 1) throw new Error('follower should move to lane 1 when clear');
  }],
  ['Lanes: lane follower target follows the current lane', () => {
    const f = DA.lanes.createLaneFollower();
    f.setLane(1, 2);
    const t = f.target(ROAD_2L.points, 0.5, 2, 16);
    if (Math.abs(t.x - 50) > 1e-9 || Math.abs(t.z - 4) > 1e-9) throw new Error('follower target wrong: ' + JSON.stringify(t));
  }],
  ['Lanes: lane follower reset returns to lane 0', () => {
    const f = DA.lanes.createLaneFollower();
    f.setLane(2, 3);
    f.reset();
    if (f.getLane() !== 0) throw new Error('reset should return to lane 0');
  }],
];
