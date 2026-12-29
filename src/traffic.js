// Deterministic traffic routing over the infinite orthogonal road grid.
// Pure module (no three/DOM): nodes are intersection indices, and routes are
// converted to right-hand-lane waypoints the renderer-side follower can steer
// toward. Roads run along x = i*ROAD_SPACING and z = j*ROAD_SPACING.
import { ROAD_SPACING, districtAt, hash2 } from './rng.js';
import { createIntersection, resolve as resolveIntersection, conflicts as conflictsIx } from './traffic/intersections.js';

export const LANE_OFFSET = 3.1; // metres from road centreline to travel lane
export const SIGNAL_CYCLE_SEC = 28;
export const STOP_LINE_OFFSET = 7; // metres before intersection centreline
export const JUNCTION_BOX_HALF = 6; // half-extent of the intersection box, metres (< STOP_LINE_OFFSET so a correctly held vehicle never occupies it)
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
export function nextJunctionAhead(agent, target) {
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
  return { axis, dir, node, distanceToStopLine, crossed: distanceToStopLine < -STOP_LINE_OFFSET };
}
export function upcomingSignal(agent, target, seed = 1, timeSec = 0) {
  const junc = nextJunctionAhead(agent, target);
  if (!junc || junc.crossed) return null; // already crossed
  const info = signalInfoAt(junc.node, junc.axis, timeSec, seed);
  return { ...info, dir: junc.dir, distanceToStopLine: junc.distanceToStopLine };
}

// ---------- unsignalized junction right-of-way (task 6.1.2.2, #35) ----------
// Where no signal controls an intersection, an approach must not enter the
// box while a perpendicular approach is using it (or is committed ahead of
// it). Deterministic v1: perpendicular competitor wins on the nearer stop
// line; exact-distance ties break on the lower agent id. Agents already
// inside the box always block — parallel-flow and crossed competitors do
// not, so the two rules cannot deadlock: a stopped agent never wins a
// competitor contest (speed > 0.5 required), while a blocked-in agent
// inside the box is evacuated first.
// Heading-derived travel axis (x-comp is sin(h), z-comp is cos(h)) — robust
// even when a route target sits behind the agent (e.g. inside the box).
function travelAxisOf(a) {
  if (!a || !Number.isFinite(a.heading)) return null;
  return Math.abs(Math.cos(a.heading)) >= Math.abs(Math.sin(a.heading)) ? 'z' : 'x';
}
export function junctionYieldAgent(agent, agents, target) {
  if (!Array.isArray(agents)) return null;
  const junc = nextJunctionAhead(agent, target);
  if (!junc || junc.crossed) return null;
  const { node, axis } = junc;
  const myAxis = travelAxisOf(agent) ?? axis;
  const nx = node.i * ROAD_SPACING, nz = node.j * ROAD_SPACING;
  for (const o of agents) {
    if (!o || o === agent) continue;
    const inside = Math.hypot(o.x - nx, o.z - nz) < JUNCTION_BOX_HALF;
    const ot = o.route && o.route.length ? o.route[o.waypointIndex] : null;
    const ojunc = ot ? nextJunctionAhead(o, ot) : null;
    const oAxis = travelAxisOf(o) ?? (ojunc ? ojunc.axis : null);
    if (oAxis && oAxis === myAxis) continue; // parallel flow never crosses — no conflict
    if (inside) return o; // perpendicular (or unknown approach) and already in the box — stay out
    if (!ojunc) continue;
    if (ojunc.node.i !== node.i || ojunc.node.j !== node.j) continue; // other junction
    if (ojunc.crossed) continue; // past this box, clearing
    const delta = ojunc.distanceToStopLine - junc.distanceToStopLine;
    const oWins = delta < -1e-6 || (Math.abs(delta) <= 1e-6 && o.id < agent.id);
    if (oWins && o.speed > 0.5) return o;
  }
  return null;
}

// ---------- intersection resolver wiring (task 5.1.3.1, WRL-0039) ----------
// The v1 junctionYieldAgent detects whether a junction is contested and
// preserves flow-through at uncontested ones; the intersection control
// resolver (src/traffic/intersections.js) then arbitrates priority among
// the conflicting approaches using arrival order, the right-hand rule and
// the anti-deadlock waiver. Approach bearings follow the module convention:
// the direction the vehicle comes FROM (0 = north, 90 = east).
const APPROACH_BEARINGS = { N: 0, E: 90, S: 180, W: 270 };
function bearingOfApproach(id) { return APPROACH_BEARINGS[id]; }
// Travelling +Z comes from S, -Z from N, +X from W, -X from E.
function approachIdFor(axis, dir) {
  if (axis === 'z') return dir > 0 ? 'S' : 'N';
  return dir > 0 ? 'W' : 'E';
}
function approachBearingFromAxis(axis, dir) {
  return bearingOfApproach(approachIdFor(axis, dir));
}
// Turn at a junction from incoming/outgoing travel bearings (0 = straight).
function turnBetween(inBearing, outBearing) {
  const d = (outBearing - inBearing + 360) % 360;
  if (d === 0 || d === 180) return 'straight';
  return d === 90 ? 'right' : 'left';
}
// Travel bearing of the segment after the agent's current target waypoint.
function outgoingTravelBearing(a) {
  const r = a.route, i = a.waypointIndex;
  if (!r || i < 0 || i + 1 >= r.length) return null;
  const dx = r[i + 1].x - r[i].x, dz = r[i + 1].z - r[i].z;
  if (Math.hypot(dx, dz) < 0.01) return null;
  if (Math.abs(dz) >= Math.abs(dx)) return dz > 0 ? 0 : 180;
  return dx > 0 ? 90 : 270;
}
function buildJunctionIntersection(node) {
  return createIntersection({
    id: `ix-${node.i}-${node.j}`,
    approaches: ['N', 'E', 'S', 'W'].map((id) => ({ id, bearing: bearingOfApproach(id), control: 'stop' })),
  });
}
function approachRecord(a, junc, node) {
  const axis = junc ? junc.axis : travelAxisOf(a);
  const dir = junc ? junc.dir
    : (axis === 'z' ? (Math.sign(Math.cos(a.heading)) || 1) : (Math.sign(Math.sin(a.heading)) || 1));
  const inTravel = approachBearingFromAxis(axis, dir) + 180;
  const out = outgoingTravelBearing(a);
  const inside = Math.hypot(a.x - node.i * ROAD_SPACING, a.z - node.j * ROAD_SPACING) < JUNCTION_BOX_HALF;
  return {
    id: a.id,
    approachId: approachIdFor(axis, dir),
    turn: out == null ? 'straight' : turnBetween(inTravel, out),
    inside,
    distToStopLine: junc ? junc.distanceToStopLine : -JUNCTION_BOX_HALF,
    speed: a.speed,
    arrivedAt: a.arrivedAt != null ? a.arrivedAt : a.spawnSerial,
    waitedSec: a.waitedSec || 0,
  };
}
/**
 * Resolve right-of-way at the junction ahead using the control resolver.
 * Returns { decision: 'go' | 'stop', yieldTo } where yieldTo is a
 * conflicting agent granted entry this tick (diagnostics for yieldingTo).
 * Returns null when there is no junction ahead or it is already crossed.
 */
export function resolveJunctionRightOfWay(agent, agents, target) {
  const junc = nextJunctionAhead(agent, target);
  if (!junc || junc.crossed) return null;
  const node = junc.node;
  const ix = buildJunctionIntersection(node);
  const participants = [agent];
  for (const o of agents || []) {
    if (!o || o === agent) continue;
    const ot = o.route && o.route.length ? o.route[o.waypointIndex] : null;
    const ojunc = ot ? nextJunctionAhead(o, ot) : null;
    const inside = Math.hypot(o.x - node.i * ROAD_SPACING, o.z - node.j * ROAD_SPACING) < JUNCTION_BOX_HALF;
    if (inside || (ojunc && ojunc.node.i === node.i && ojunc.node.j === node.j && !ojunc.crossed)) participants.push(o);
  }
  const records = participants.map((a) => {
    const aj = a === agent ? junc : (a.route && a.route.length ? nextJunctionAhead(a, a.route[a.waypointIndex]) : null);
    return approachRecord(a, aj, node);
  });
  const decisions = resolveIntersection(ix, records);
  const decision = decisions.get(agent.id);
  if (decision === 'go') return { decision, yieldTo: null };
  const mine = records[0];
  for (const r of records) {
    if (r.id === agent.id) continue;
    if (decisions.get(r.id) === 'go' && conflictsIx(ix, mine, r)) return { decision, yieldTo: r.id };
  }
  return { decision, yieldTo: null };
}

// ---------- signal head visuals (task 6.1.2.2.3) ----------
// Pure placement/lamp mapping so the renderer only instances what is tested
// here. Heads sit on the far-right corner for each approach, facing the
// traffic they control; lamps are offset toward that facing direction.
export const SIGNAL_CORNER_OFFSET = 7.6;
export const SIGNAL_LAMP_HEIGHTS = { red: 5.25, amber: 4.7, green: 4.15 };
export function signalLampStates(state) {
  return { red: state === 'red', amber: state === 'amber', green: state === 'green' };
}
export function signalHeadPlacements(node) {
  const { x: nx, z: nz } = nodeToWorld(node);
  const o = SIGNAL_CORNER_OFFSET;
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
// ---------- lane changes / overtaking (task 6.1.2.2.3, v1) ----------
// Roads are single-lane-per-direction (travel lane at LANE_OFFSET on the
// left of heading; see lanePoint). A lane change here is therefore an
// overtake move into the opposing lane: lateral 0 = own lane,
// OVERTAKE_LATERAL = 2*LANE_OFFSET = opposing lane centre. The follower
// shifts its effective waypoint sideways by its lateral value, so the
// renderer needs no changes. Honest v1 limits: suppressed while turning
// hard, at low speed, and near the route end; no multi-lane highways.
export const OVERTAKE_LATERAL = 2 * LANE_OFFSET;
export const LANE_CHANGE_RATE = 2.2; // m/s lateral ease

export function ensureLaneState(agent) {
  if (!agent.lane || typeof agent.lane !== 'object') agent.lane = { state: 'in', lateral: 0 };
  if (!['in', 'out', 'passing', 'returning'].includes(agent.lane.state)) agent.lane.state = 'in';
  if (!Number.isFinite(agent.lane.lateral)) agent.lane.lateral = 0;
  agent.lane.lateral = Math.max(0, Math.min(OVERTAKE_LATERAL, agent.lane.lateral));
  return agent.lane;
}
export function lateralOffsetFor(agent) {
  return agent && agent.lane && Number.isFinite(agent.lane.lateral) ? agent.lane.lateral : 0;
}

function frameOf(agent) {
  const fx = Math.sin(agent.heading), fz = Math.cos(agent.heading);
  const rx = Math.cos(agent.heading), rz = -Math.sin(agent.heading); // toward opposing lane
  return { fx, fz, rx, rz };
}
function relFrame(agent, other) {
  const { fx, fz, rx, rz } = frameOf(agent);
  const dx = other.x - agent.x, dz = other.z - agent.z;
  return { fwd: dx * fx + dz * fz, side: dx * rx + dz * rz };
}

// Lateral coordinates are absolute: 0 = own-lane centre, OVERTAKE_LATERAL
// = opposing-lane centre. sideAbs converts agent-relative side using the
// agent's current lateral offset.
// Nearest slower vehicle ahead in my corridor (own lane or my current
// lateral line), or null.
export function leaderAheadOf(agent, agents) {
  if (!Array.isArray(agents)) return null;
  const myLat = lateralOffsetFor(agent);
  let best = null;
  for (const o of agents) {
    if (!o || o === agent) continue;
    const { fwd, side } = relFrame(agent, o);
    if (fwd <= 0 || fwd > 28) continue;
    const sideAbs = side + myLat;
    if (Math.abs(sideAbs) > 2.8 && Math.abs(sideAbs - myLat) > 2.8) continue;
    if (!(o.speed < agent.targetSpeed * 0.92)) continue;
    if (!best || fwd < best.fwd) best = { agent: o, fwd, side };
  }
  return best;
}

// Vehicle being passed (own-lane corridor, may be alongside/behind by up
// to 8 m) — used to hold the 'passing' state until truly clear.
export function vehicleBeingPassed(agent, agents) {
  if (!Array.isArray(agents)) return null;
  const myLat = lateralOffsetFor(agent);
  let best = null;
  for (const o of agents) {
    if (!o || o === agent) continue;
    const { fwd, side } = relFrame(agent, o);
    if (fwd <= -8 || fwd > 28) continue;
    const sideAbs = side + myLat;
    if (Math.abs(sideAbs) > 2.8) continue;
    if (!(o.speed < agent.targetSpeed * 0.92)) continue;
    if (!best || Math.abs(fwd) < Math.abs(best.fwd)) best = { agent: o, fwd, side };
  }
  return best;
}

// Opposing-direction vehicle in the overtaking corridor within 75 m.
export function oncomingTrafficAhead(agent, agents) {
  if (!Array.isArray(agents)) return false;
  for (const o of agents) {
    if (!o || o === agent) continue;
    let dh = o.heading - agent.heading;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    if (Math.cos(dh) > -0.6) continue; // not opposing
    const { fwd, side } = relFrame(agent, o);
    if (fwd <= 0 || fwd > 75) continue;
    const sideAbs = side + lateralOffsetFor(agent);
    if (Math.abs(sideAbs - OVERTAKE_LATERAL) > 3.4) continue;
    return true;
  }
  return false;
}

/**
 * Pure lane-change decision: given the agent's current lane state and the
 * surrounding agents, returns the next state ('in'|'out'|'passing'|
 * 'returning'). ctx: {headingError (rad), atRouteEnd (bool)} suppressions.
 * Does not mutate the agent.
 */
export function decideLaneChange(agent, agents, ctx = {}) {
  const lane = agent.lane && typeof agent.lane === 'object' ? agent.lane : { state: 'in', lateral: 0 };
  const state = ['in', 'out', 'passing', 'returning'].includes(lane.state) ? lane.state : 'in';
  const lateral = Number.isFinite(lane.lateral) ? lane.lateral : 0;
  const leader = leaderAheadOf(agent, agents);
  const oncoming = oncomingTrafficAhead(agent, agents);
  const suppressed = Math.abs(ctx.headingError || 0) > 0.5 || ctx.atRouteEnd === true || (agent.speed || 0) < 3;
  switch (state) {
    case 'in':
      if (leader && !oncoming && !suppressed && agent.speed > leader.agent.speed + 0.5) return 'out';
      return 'in';
    case 'out':
      if (lateral >= OVERTAKE_LATERAL - 0.2) return 'passing';
      if (oncoming && leader && leader.fwd > 4) return 'returning'; // abort, still well behind
      return 'out';
    case 'passing':
      if (!vehicleBeingPassed(agent, agents)) return 'returning';
      return 'passing';
    case 'returning':
      if (lateral <= 0.05) return 'in';
      return 'returning';
    default:
      return 'in';
  }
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

  let diff = headingBetween(agent, target) - agent.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;

  // Lane change / overtake (task 6.1.2.2.3): only when the caller supplies
  // the agent list. Decides the next lane state, eases lateral toward its
  // goal, and shifts the effective waypoint toward the opposing lane.
  // LOD (task 5.1.4.1): reduced-fidelity agents (lodDetail >= 1) skip
  // lane-change and per-corner work; signals stay enforced.
  let effTarget = target;
  if (Array.isArray(options.agents) && !options.lodDetail) {
    const lane = ensureLaneState(agent);
    lane.state = decideLaneChange(agent, options.agents, {
      headingError: Math.abs(diff),
      atRouteEnd: agent.waypointIndex >= agent.route.length - 2,
    });
    const goal = (lane.state === 'out' || lane.state === 'passing') ? OVERTAKE_LATERAL : 0;
    const maxStep = LANE_CHANGE_RATE * stepDt;
    lane.lateral += Math.max(-maxStep, Math.min(maxStep, goal - lane.lateral));
    if (lane.state === 'returning' && lane.lateral <= 0.05) { lane.lateral = 0; lane.state = 'in'; }
    if (lane.lateral > 0) {
      const { rx, rz } = frameOf(agent);
      effTarget = { x: target.x + rx * lane.lateral, z: target.z + rz * lane.lateral };
    }
    diff = headingBetween(agent, effTarget) - agent.heading;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
  }

  const desired = headingBetween(agent, effTarget);
  diff = desired - agent.heading;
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
  // Unsignalized junction right-of-way (task 6.1.2.2, #35; arbitrated by
  // the intersection resolver, task 5.1.3.1): when a perpendicular
  // competitor holds priority, brake to the stop line and hold (same
  // profile as a red). signalState stays null to signal this is not a
  // phase stop; yieldingTo records the competitor for debugging.
  // v1 junctionYieldAgent detects conflict presence (and preserves
  // flow-through at uncontested junctions); resolveJunctionRightOfWay
  // arbitrates priority among the conflicting approaches via arrival
  // order, the right-hand rule and the anti-deadlock waiver.
  // Skipped for reduced-fidelity LOD agents (task 5.1.4.1).
  agent.yieldingTo = null;
  if (options.yieldUnsignalized && !agent.signalState && !options.lodDetail) {
    const yieldTo = junctionYieldAgent(agent, options.agents, target);
    if (yieldTo) {
      const rw = resolveJunctionRightOfWay(agent, options.agents, target);
      const blocking = rw && rw.decision === 'stop' ? (rw.yieldTo ?? yieldTo.id ?? null) : null;
      agent.yieldingTo = blocking;
      if (rw && rw.decision === 'stop') {
        const junc = nextJunctionAhead(agent, target);
        const dist = junc ? junc.distanceToStopLine : Infinity;
        const cap = dist <= 0.5 ? 0 : Math.sqrt(2 * 3.0 * Math.max(0, dist - 0.4));
        desiredSpeed = Math.min(desiredSpeed, cap);
        if (cap === 0) agent.speed = 0;
        // Accumulate wait time for the resolver's anti-deadlock waiver.
        agent.waitedSec = (agent.waitedSec || 0) + stepDt;
      }
    } else {
      agent.waitedSec = 0; // conflict cleared — wait credit resets
    }
  } else {
    agent.waitedSec = 0;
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
