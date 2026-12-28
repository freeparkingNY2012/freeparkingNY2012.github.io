// DRIVE AMERICA — traffic/lanes.js
// Lane following and lane changes (SPEC §5.1.2.1, issue #292).
// Lane positioning, speed compliance, and lane-change decision logic. DOM-free
// and deterministic given its inputs.
//
// Lane model: each road is treated as a single direction of travel (a route
// uses directed travel along the road's centerline from points[0] to points[n]).
// A road of width W with N lanes has lane width W/N. Lane k (0..N-1) is offset
// laterally from the centerline by (k - (N-1)/2) * laneWidth. Lane 0 is the
// rightmost lane, lane N-1 the leftmost. Vehicles follow their lane's lateral
// offset while advancing along the centerline; lane changes move to an
// adjacent lane only when the target lane is clear.
//
// Non-goal (separate task #293): intersection right-of-way.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.lanes = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Default lane counts per road surface class.
  const LANES_BY_SURFACE = {
    highway: 3,
    arterial: 2,
    local: 1,
  };

  const LANES_DEFAULTS = {
    lanes: LANES_BY_SURFACE,      // lane count per surface type
    laneChangeLookahead: 30,     // m ahead to check before changing into a lane
    laneChangeLookbehind: 15,    // m behind to check (don't cut off)
    minSpeedForLaneChange: 5,    // m/s below which changes are suppressed
    speedLimitScale: 1.0,         // multiplier on road speedLimit
  };

  // Number of lanes for a surface type.
  function lanesForSurface(type, config) {
    const m = (config && config.lanes) || LANES_BY_SURFACE;
    return Math.max(1, m[type] != null ? m[type] : 1);
  }

  // Keep a lane index within [0, lanes-1].
  function clampLane(lane, lanes) {
    if (lane < 0) return 0;
    if (lane > lanes - 1) return lanes - 1;
    return lane;
  }

  // Lateral offset (x,z offset vector) of a lane from the road centerline.
  // Returns {dx, dz} in world space given the road tangent at the point.
  function laneOffset(lane, lanes, roadWidth) {
    const laneWidth = roadWidth / lanes;
    return (lane - (lanes - 1) / 2) * laneWidth;
  }

  // Position at parameter t in [0,1] along a polyline (points: [[x,0,z], ...]).
  // Returns {x, z, segIndex, segT}.
  function pointAt(points, t) {
    const segs = points.length - 1;
    if (segs <= 0) return { x: points[0][0], z: points[0][2], segIndex: 0, segT: 0 };
    if (t <= 0) return { x: points[0][0], z: points[0][2], segIndex: 0, segT: 0 };
    if (t >= 1) return { x: points[segs][0], z: points[segs][2], segIndex: segs - 1, segT: 1 };
    let total = 0;
    const lens = new Array(segs);
    for (let i = 0; i < segs; i++) {
      lens[i] = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][2] - points[i][2]);
      total += lens[i];
    }
    let target = t * total;
    for (let i = 0; i < segs; i++) {
      if (target <= lens[i] || i === segs - 1) {
        const f = lens[i] > 0 ? target / lens[i] : 0;
        return {
          x: points[i][0] + (points[i + 1][0] - points[i][0]) * f,
          z: points[i][2] + (points[i + 1][2] - points[i][2]) * f,
          segIndex: i,
          segT: f,
        };
      }
      target -= lens[i];
    }
    return { x: points[segs][0], z: points[segs][2], segIndex: segs - 1, segT: 1 };
  }

  // Unit tangent (travel direction) at t, and unit normal (left perpendicular).
  // Returns {tx, tz, nx, nz}.
  function frameAt(points, t) {
    const p = pointAt(points, t);
    const i = p.segIndex;
    const a = points[i], b = points[i + 1] || points[i];
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const len = Math.hypot(dx, dz) || 1e-9;
    const tx = dx / len, tz = dz / len;
    // left perpendicular in the xz plane: (-tz, tx)
    return { tx: tx, tz: tz, nx: -tz, nz: tx };
  }

  // Target world position for a vehicle in `lane` at progress `t` on a road.
  // Returns {x, z}.
  function laneTarget(points, t, lane, lanes, roadWidth) {
    const p = pointAt(points, t);
    const f = frameAt(points, t);
    const off = laneOffset(lane, lanes, roadWidth);
    return { x: p.x + f.nx * off, z: p.z + f.nz * off };
  }

  // Clamp a vehicle's speed to the road's speed limit (respect limits).
  function limitSpeed(speed, road, config) {
    const scale = (config && config.speedLimitScale != null) ? config.speedLimitScale : LANES_DEFAULTS.speedLimitScale;
    const limit = (road.speedLimit || 30) * scale;
    return speed < limit ? speed : limit;
  }

  // Lane-change decision. Given the vehicle's current lane and arc-length
  // progress along the road, the set of neighboring vehicles on the same road,
  // and a preferred direction, decide whether a lane change is safe.
  //
  // ctx = {
  //   currentLane, lanes, myDistance, mySpeed,
  //   neighbors: [{ distance, lane, speed }],  // other vehicles on the same road
  //   preferredDir: +1 (left) or -1 (right), optional, default +1
  //   config
  // }
  // Returns { change, toLane, dir, reason }.
  function planLaneChange(ctx) {
    const cfg = Object.assign({}, LANES_DEFAULTS, ctx.config || {});
    const lanes = ctx.lanes;
    const currentLane = ctx.currentLane;
    const myDistance = ctx.myDistance;
    const mySpeed = ctx.mySpeed;

    if (lanes <= 1) return { change: false, toLane: currentLane, dir: 0, reason: 'single-lane-road' };

    // suppress changes at very low speed (no room to maneuver)
    if (mySpeed < cfg.minSpeedForLaneChange) {
      return { change: false, toLane: currentLane, dir: 0, reason: 'too-slow' };
    }

    // try preferred direction first, then the other.
    const dirs = [];
    const pref = ctx.preferredDir != null ? ctx.preferredDir : 1;
    dirs.push(pref, pref === 1 ? -1 : 1);

    const neighbors = ctx.neighbors || [];
    for (const dir of dirs) {
      const targetLane = currentLane + dir;
      if (targetLane < 0 || targetLane > lanes - 1) continue;
      // a neighbor blocks the target lane if it is in that lane within the
      // lookahead/lookbehind corridor (in meters) along the road.
      let blocked = false;
      for (const nb of neighbors) {
        if (nb.lane !== targetLane) continue;
        const dd = nb.distance - myDistance;
        if (dd >= -cfg.laneChangeLookbehind && dd <= cfg.laneChangeLookahead) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        return { change: true, toLane: targetLane, dir: dir, reason: 'clear' };
      }
    }
    return { change: false, toLane: currentLane, dir: 0, reason: 'blocked' };
  }

  // Stateful lane follower: tracks a vehicle's lane on the current road and
  // produces the next lane decision. Pure logic, no DOM.
  function createLaneFollower(config) {
    const cfg = Object.assign({}, LANES_DEFAULTS, config || {});
    let lane = 0;
    let lastDecision = null;

    function setLane(l, lanes) { lane = clampLane(l, lanes); }
    function getLane() { return lane; }
    function reset() { lane = 0; lastDecision = null; }

    function decide(ctx) {
      ctx = ctx || {};
      ctx.config = cfg;
      const decision = planLaneChange(ctx);
      lastDecision = decision;
      if (decision.change) lane = decision.toLane;
      return decision;
    }

    function target(points, t, lanes, roadWidth) {
      return laneTarget(points, t, lane, lanes, roadWidth);
    }

    return {
      setLane: setLane,
      getLane: getLane,
      reset: reset,
      decide: decide,
      target: target,
      get lastDecision() { return lastDecision; },
    };
  }

  return {
    LANES_BY_SURFACE: LANES_BY_SURFACE,
    LANES_DEFAULTS: LANES_DEFAULTS,
    lanesForSurface: lanesForSurface,
    clampLane: clampLane,
    laneOffset: laneOffset,
    pointAt: pointAt,
    frameAt: frameAt,
    laneTarget: laneTarget,
    limitSpeed: limitSpeed,
    planLaneChange: planLaneChange,
    createLaneFollower: createLaneFollower,
  };
});
