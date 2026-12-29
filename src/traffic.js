// Deterministic traffic routing over the infinite orthogonal road grid.
// Pure module (no three/DOM): nodes are intersection indices, and routes are
// converted to right-hand-lane waypoints the renderer-side follower can steer
// toward. Roads run along x = i*ROAD_SPACING and z = j*ROAD_SPACING.
import { ROAD_SPACING, districtAt, hash2 } from './rng.js';
import { gridRoadHalfWidth, ROADSIDE_CLEARANCE } from './roadField.js';

export const LANE_OFFSET = 3.1; // metres from road centreline to travel lane
export const SIGNAL_CYCLE_SEC = 28;
export const STOP_LINE_OFFSET = 7; // metres before intersection centreline
const MAX_ROUTE_NODES = 24;
const MAX_GOAL_DELTA_NODES = 10;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function nodeToWorld(node) {
  return { x: node.i * ROAD_SPACING, z: node.j * ROAD_SPACING };
}
export function nodeAtWorld(x, z) {
  return { i: Math.round(x / ROAD_SPACING), j: Math.round(z / ROAD_SPACING) };
}
export function sameNode(a, b) { return a.i === b.i && a.j === b.j; }
export function distanceToRoad(x, z) {
  const rx = Math.round(x / ROAD_SPACING) * ROAD_SPACING;
  const rz = Math.round(z / ROAD_SPACING) * ROAD_SPACING;
  return Math.min(Math.abs(x - rx), Math.abs(z - rz));
}
export function isOnRoad(x, z, tolerance = LANE_OFFSET + 0.05) {
  return distanceToRoad(x, z) <= tolerance;
}
export function segmentDirection(from, to) {
  const di = Math.sign(to.i - from.i);
  const dj = Math.sign(to.j - from.j);
  if (Math.abs(to.i - from.i) + Math.abs(to.j - from.j) !== 1) {
    throw new Error(`route segment is not between adjacent nodes: ${JSON.stringify(from)} -> ${JSON.stringify(to)}`);
  }
  if (di !== 0) return { axis: 'x', dir: di };
  return { axis: 'z', dir: dj };
}
// Lane point on an adjacent-node segment. Heading convention matches the
// vehicle model: heading 0 = +Z, heading +PI/2 = +X. Offsets keep traffic on
// the right-hand side for the direction of travel.
export function lanePoint(from, to, t = 0) {
  const tt = clamp(t, 0, 1);
  const a = nodeToWorld(from);
  const b = nodeToWorld(to);
  const { axis, dir } = segmentDirection(from, to);
  const x = a.x + (b.x - a.x) * tt;
  const z = a.z + (b.z - a.z) * tt;
  if (axis === 'z') return { x: x + (dir > 0 ? -LANE_OFFSET : LANE_OFFSET), z };
  return { x, z: z + (dir > 0 ? LANE_OFFSET : -LANE_OFFSET) };
}
export function headingBetween(a, b) {
  return Math.atan2(b.x - a.x, b.z - a.z);
}
/**
 * Shortest Manhattan path between two grid nodes, inclusive. When both axes
 * remain, the seeded rng chooses the next axis weighted by remaining steps,
 * producing varied but reproducible streets instead of one canonical corner.
 */
export function planGridRoute(start, goal, rng) {
  if (!rng) throw new Error('planGridRoute requires a seeded rng function');
  const route = [{ i: start.i, j: start.j }];
  let { i, j } = start;
  let guard = 0;
  while ((i !== goal.i || j !== goal.j) && guard++ < MAX_ROUTE_NODES * 4) {
    const remI = Math.abs(goal.i - i);
    const remJ = Math.abs(goal.j - j);
    let stepI;
    if (remI === 0) stepI = false;
    else if (remJ === 0) stepI = true;
    else stepI = rng() < remI / (remI + remJ);
    if (stepI) i += Math.sign(goal.i - i);
    else j += Math.sign(goal.j - j);
    route.push({ i, j });
  }
  return route;
}
// Convert node path to lane waypoints. Internal nodes emit both the incoming
// approach point and outgoing exit point so followers curve through the
// intersection box instead of snapping laterally between lanes.
export function buildLaneRoute(nodes, startFraction = 0) {
  if (!Array.isArray(nodes) || nodes.length < 2) throw new Error('buildLaneRoute needs at least two nodes');
  const points = [];
  const push = (p) => {
    const last = points[points.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.01) points.push(p);
  };
  push(lanePoint(nodes[0], nodes[1], startFraction));
  for (let k = 1; k < nodes.length - 1; k++) {
    push(lanePoint(nodes[k - 1], nodes[k], 1));
    push(lanePoint(nodes[k], nodes[k + 1], 0));
  }
  push(lanePoint(nodes[nodes.length - 2], nodes[nodes.length - 1], 1));
  return points;
}
export function routeLength(points) {
  let total = 0;
  for (let k = 1; k < points.length; k++) total += Math.hypot(points[k].x - points[k - 1].x, points[k].z - points[k - 1].z);
  return total;
}
export function sampleRoutePoints(points, step = 5) {
  const out = [];
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1], b = points[k];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / Math.max(0.5, step)));
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}
// Seeded goal selection: routes should cross districts rather than only loop
// around the spawn block. Mix toward-origin, outward, and ring journeys.
export function chooseRouteGoal(start, rng) {
  if (!rng) throw new Error('chooseRouteGoal requires a seeded rng function');
  const startWorld = nodeToWorld(start);
  const roll = rng();
  let goal;
  if (roll < 0.42) {
    goal = nodeAtWorld(
      startWorld.x * 0.45 + (rng() - 0.5) * 4 * ROAD_SPACING,
      startWorld.z * 0.45 + (rng() - 0.5) * 4 * ROAD_SPACING,
    );
  } else if (roll < 0.65) {
    goal = nodeAtWorld(
      startWorld.x * 1.7 + (rng() - 0.5) * 4 * ROAD_SPACING,
      startWorld.z * 1.7 + (rng() - 0.5) * 4 * ROAD_SPACING,
    );
  } else {
    const angle = rng() * Math.PI * 2;
    const distNodes = 3 + rng() * 7;
    goal = {
      i: start.i + Math.round(Math.cos(angle) * distNodes),
      j: start.j + Math.round(Math.sin(angle) * distNodes),
    };
  }
  goal = {
    i: start.i + clamp(goal.i - start.i, -MAX_GOAL_DELTA_NODES, MAX_GOAL_DELTA_NODES),
    j: start.j + clamp(goal.j - start.j, -MAX_GOAL_DELTA_NODES, MAX_GOAL_DELTA_NODES),
  };
  if (Math.abs(goal.i - start.i) + Math.abs(goal.j - start.j) < 3) goal.i += 3;
  return goal;
}

// ---------- intersection signals (task 6.1.2.2.1) ----------
// Fixed-time two-phase signals. The 28 s cycle is, in phase time:
//   0-10 NS green | 10-12 NS amber | 12-14 all-red |
//  14-24 EW green | 24-26 EW amber | 26-28 all-red
// Each intersection gets a deterministic offset from (seed, i, j), so phases
// are reproducible for a world seed but not synchronised grid-wide.
export function signalInfoAt(node, approachAxis, timeSec = 0, seed = 1) {
  if (approachAxis !== 'x' && approachAxis !== 'z') throw new Error(`unknown signal approach axis: ${approachAxis}`);
  const cycle = SIGNAL_CYCLE_SEC;
  const offsetSec = hash2(node.i, node.j, (seed ^ 0x51ab3f) >>> 0) * cycle;
  const phaseTime = ((timeSec + offsetSec) % cycle + cycle) % cycle;
  let state;
  if (approachAxis === 'z') state = phaseTime < 10 ? 'green' : phaseTime < 12 ? 'amber' : 'red';
  else state = phaseTime < 14 ? 'red' : phaseTime < 24 ? 'green' : phaseTime < 26 ? 'amber' : 'red';
  return { state, phaseTime, offsetSec, cycleSec: cycle, approachAxis, node: { i: node.i, j: node.j } };
}
export function signalStateAt(node, approachAxis, timeSec = 0, seed = 1) {
  return signalInfoAt(node, approachAxis, timeSec, seed).state;
}
/**
 * The next intersection ahead of an agent steering at `target`, if any:
 * travel axis from the dominant target delta, node = next grid crossing on
 * that axis snapped to the current road line on the other axis. The stop
 * line sits STOP_LINE_OFFSET before the centreline; distances go negative
 * once inside the intersection box (committed, signal no longer applies).
 */
export function upcomingSignal(agent, target, seed = 1, timeSec = 0) {
  if (!target) return null;
  const dx = target.x - agent.x;
  const dz = target.z - agent.z;
  if (Math.hypot(dx, dz) < 0.01) return null;
  let axis, dir, node, distanceToStopLine;
  if (Math.abs(dz) >= Math.abs(dx)) {
    axis = 'z'; dir = Math.sign(dz);
    const j = dir > 0 ? Math.floor(agent.z / ROAD_SPACING) + 1 : Math.ceil(agent.z / ROAD_SPACING) - 1;
    node = { i: Math.round(agent.x / ROAD_SPACING), j };
    distanceToStopLine = (j * ROAD_SPACING - dir * STOP_LINE_OFFSET - agent.z) * dir;
  } else {
    axis = 'x'; dir = Math.sign(dx);
    const i = dir > 0 ? Math.floor(agent.x / ROAD_SPACING) + 1 : Math.ceil(agent.x / ROAD_SPACING) - 1;
    node = { i, j: Math.round(agent.z / ROAD_SPACING) };
    distanceToStopLine = (i * ROAD_SPACING - dir * STOP_LINE_OFFSET - agent.x) * dir;
  }
  if (distanceToStopLine < -STOP_LINE_OFFSET) return null; // already crossed
  const info = signalInfoAt(node, axis, timeSec, seed);
  return { ...info, dir, distanceToStopLine };
}

// ---------- signal head visuals (task 6.1.2.2.3) ----------
// Pure placement/lamp mapping so the renderer only instances what is tested
// here. Heads sit on the far-right corner for each approach, facing the
// traffic they control; lamps are offset toward that facing direction.
export const SIGNAL_CORNER_OFFSET = 7.6;
export const SIGNAL_LAMP_HEIGHTS = { red: 5.25, amber: 4.7, green: 4.15 };
// Keep the established local-road corner position, but widen it at highway
// junctions. One metre beyond the widest pavement clears the pole and the
// 0.55 m signal-head footprint; lamps are only 0.18 m proud of that head.
export function signalCornerOffset(node) {
  const { x: nx, z: nz } = nodeToWorld(node);
  const required = Math.max(gridRoadHalfWidth(nx), gridRoadHalfWidth(nz)) + ROADSIDE_CLEARANCE.signal;
  return Math.max(SIGNAL_CORNER_OFFSET, required);
}
export function signalLampStates(state) {
  return { red: state === 'red', amber: state === 'amber', green: state === 'green' };
}
export function signalHeadPlacements(node) {
  const { x: nx, z: nz } = nodeToWorld(node);
  const o = signalCornerOffset(node);
  const at = (axis, dir, x, z, faceX, faceZ) => ({ node: { i: node.i, j: node.j }, axis, dir, x, z, faceX, faceZ });
  return [
    at('z', 1, nx - o, nz + o, 0, -1),  // travel +Z: far side, right is -X, face -Z
    at('z', -1, nx + o, nz - o, 0, 1),  // travel -Z: far side, right is +X, face +Z
    at('x', 1, nx + o, nz + o, -1, 0),  // travel +X: far side, right is +Z, face -X
    at('x', -1, nx - o, nz - o, 1, 0),  // travel -X: far side, right is -Z, face +X
  ];
}
export function signalLampPlacements(node) {
  const lamps = [];
  for (const head of signalHeadPlacements(node)) {
    for (const color of ['red', 'amber', 'green']) {
      lamps.push({
        node: head.node, axis: head.axis, dir: head.dir, color,
        x: head.x + head.faceX * 0.18,
        z: head.z + head.faceZ * 0.18,
        height: SIGNAL_LAMP_HEIGHTS[color],
        faceX: head.faceX, faceZ: head.faceZ,
      });
    }
  }
  return lamps;
}
/**
 * Advance an agent along lane waypoints by one dt. Mutates
 * {x,z,heading,speed,targetSpeed,route,waypointIndex}. Returns:
 *  - 'driving'     moved normally
 *  - 'complete'    final waypoint reached (caller should plan a new route)
 *  - 'off-route'   safety invariant tripped (caller should respawn/replan)
 * Speed eases down for heading error (bends) and optionally for an obstacle.
 */
export function advanceRouteFollower(agent, dt, options = {}) {
  const offRoadTolerance = options.offRoadTolerance ?? 8.5;
  const roadDistance = options.roadDistance ?? distanceToRoad;
  if (!Array.isArray(agent.route) || agent.route.length < 2 || agent.waypointIndex >= agent.route.length) return 'complete';
  const stepDt = Math.max(0, dt);
  let target = agent.route[agent.waypointIndex];
  let dx = target.x - agent.x;
  let dz = target.z - agent.z;
  let dist = Math.hypot(dx, dz);
  const accept = Math.max(2.2, agent.speed * stepDt * 1.6);
  let guard = 0;
  while (dist < accept && agent.waypointIndex < agent.route.length - 1 && guard++ < 4) {
    agent.waypointIndex++;
    target = agent.route[agent.waypointIndex];
    dx = target.x - agent.x; dz = target.z - agent.z; dist = Math.hypot(dx, dz);
  }
  if (agent.waypointIndex >= agent.route.length - 1 && dist < accept) return 'complete';

  // Optional multi-lane motion. Route waypoints remain the deterministic
  // centre of the cruising lane; a signed lateral offset moves the follower
  // toward the passing lane without changing route planning or signal logic.
  if (options.laneChanges && Number.isFinite(agent.laneTarget)) {
    agent.laneOffset = stepLaneOffset(agent.laneOffset || 0, agent.laneTarget, stepDt);
  }
  if (Number.isFinite(agent.laneOffset) && Math.abs(agent.laneOffset) > 0.0001) {
    const previous = agent.route[Math.max(0, agent.waypointIndex - 1)];
    const baseTarget = agent.route[agent.waypointIndex];
    const segmentHeading = headingBetween(previous, baseTarget);
    const rightX = -Math.cos(segmentHeading), rightZ = Math.sin(segmentHeading);
    target = { x: target.x + rightX * agent.laneOffset, z: target.z + rightZ * agent.laneOffset };
    dx = target.x - agent.x; dz = target.z - agent.z; dist = Math.hypot(dx, dz);
  }

  const desired = headingBetween(agent, target);
  let diff = desired - agent.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  agent.heading += diff * Math.min(1, stepDt * 3.4);

  const bendFactor = 1 - 0.45 * Math.min(1, Math.abs(diff) / 1.1);
  let desiredSpeed = agent.targetSpeed * bendFactor;

  // Signal compliance (task 6.1.2.2.2): brake to the stop line on red/amber.
  // Amber is treated as committed only when already fast and very close.
  agent.signalState = null; agent.signalNode = null; agent.signalDistance = null;
  if (options.signalsEnabled && Number.isFinite(options.signalSeed) && Number.isFinite(options.signalTimeSec)) {
    const signal = upcomingSignal(agent, target, options.signalSeed, options.signalTimeSec);
    if (signal) {
      agent.signalState = signal.state;
      agent.signalNode = signal.node;
      agent.signalDistance = signal.distanceToStopLine;
      const committed = signal.state === 'amber' && signal.distanceToStopLine < 6 && agent.speed > 6;
      if (!committed && signal.state !== 'green' && signal.distanceToStopLine >= -0.5) {
        const cap = signal.distanceToStopLine <= 0.5 ? 0 : Math.sqrt(2 * 3.0 * Math.max(0, signal.distanceToStopLine - 0.4));
        desiredSpeed = Math.min(desiredSpeed, cap);
        if (cap === 0) agent.speed = 0; // held at the line until green
      }
    }
  }
  const speedRate = desiredSpeed < agent.speed ? 5 : 0.8;
  agent.speed += (desiredSpeed - agent.speed) * Math.min(1, stepDt * speedRate);
  if (options.obstacleSlow) agent.speed = Math.max(0, agent.speed - stepDt * 14);

  agent.x += Math.sin(agent.heading) * agent.speed * stepDt;
  agent.z += Math.cos(agent.heading) * agent.speed * stepDt;
  if (!Number.isFinite(agent.x) || !Number.isFinite(agent.z)) return 'off-route';
  if (roadDistance(agent.x, agent.z) > offRoadTolerance) return 'off-route';
  return 'driving';
}
// Relative traffic presence by district; used for spawn acceptance/speed mix.
const DISTRICT_WEIGHTS = {
  city: 1.0,
  suburban: 0.75,
  smalltown: 0.52,
  rural: 0.28,
  desert: 0.1,
  forest: 0.2,
  mountain: 0.14,
};
export function trafficDensityWeight(district) {
  return DISTRICT_WEIGHTS[district] ?? 0.25;
}
export function districtTrafficWeightAt(x, z, seed) {
  return trafficDensityWeight(districtAt(x, z, seed));
}

// ---------- lane changes (task 6.1.2.2 remainder, WRL-011) ----------
// Pure helpers for multi-lane overtaking / return-to-lane decisions.
// laneIndex 0 = inner/right cruising lane, 1 = outer/left passing lane.
export const LANE_CHANGE_OFFSET_M = 1.5;
export const LANE_CHANGE_MIN_SPEED = 4.0; // m/s
export const LANE_CHANGE_GAP_M = 14.0;    // clear gap required in target lane

export function shouldChangeLane({ currentLane = 0, speed = 0, aheadBlocked = false, targetLaneClear = true, nearIntersection = false } = {}) {
  if (nearIntersection || speed < LANE_CHANGE_MIN_SPEED || !targetLaneClear) {
    return currentLane;
  }
  if (currentLane === 0 && aheadBlocked) return 1;
  if (currentLane === 1 && !aheadBlocked) return 0;
  return currentLane;
}

export function laneOffsetForLane(lane) {
  // Cruising lane is the existing right-hand route. The passing lane moves
  // toward the road centre by 1.5 m, staying on the same side of the road.
  return lane === 1 ? -LANE_CHANGE_OFFSET_M : 0;
}

export function stepLaneOffset(currentOffset, targetLane, dt, rate = 1.8) {
  const cur = Number.isFinite(currentOffset) ? currentOffset : 0;
  const target = laneOffsetForLane(targetLane);
  const stepDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
  const maxStep = Math.max(0.1, rate) * stepDt;
  const delta = target - cur;
  if (Math.abs(delta) <= maxStep) return target;
  return cur + Math.sign(delta) * maxStep;
}
