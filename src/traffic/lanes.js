// Drive America — lane following and lane changes (task 5.1.2.1).
// Lane positioning relative to road edges, speed compliance against
// road limits, and safe lane-change decision logic. DOM-free.
// No intersection behavior (task 5.1.3.1).
DA.trafficLanes = (function () {
  "use strict";

  const DEFAULTS = {
    laneWidth: 3.6,          // world units per lane
    minGap: 5.0,             // minimum front/rear gap to allow a lane change
    minSpeedForChange: 3.0,  // no lane changes below this speed
    changeSpeed: 2.0,        // lateral units per second while changing
    changeCooldown: 0.5,     // seconds between lane changes (anti-oscillation)
    changeChance: 0.02,      // per-step prompt probability at speed
  };

  // Lane offsets relative to the road centerline, in driving order:
  // lane 0 is the rightmost lane, lane n-1 the leftmost.
  function laneOffsets(lanes, laneWidth) {
    const w = laneWidth || DEFAULTS.laneWidth;
    const n = Math.max(1, Math.floor(lanes) || 1);
    const offsets = [];
    const half = (w * n) / 2;
    for (let i = 0; i < n; i++) {
      offsets.push(-half + w * (i + 0.5));
    }
    return offsets;
  }

  // Unit direction from point a to point b (x, z pairs).
  function edgeDirection(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 1e-9) return [0, 0];
    return [dx / len, dz / len];
  }

  // Signed lateral offset of point (px, pz) from segment a->b.
  // Positive = left of the driving direction, negative = right.
  function lateralOffset(px, pz, ax, az, bx, bz) {
    const [ux, uz] = edgeDirection(ax, az, bx, bz);
    return (px - ax) * (-uz) + (pz - az) * ux;
  }

  // World position along segment a->b at parameter t (0..1), shifted
  // to lane `laneIndex` on a road with `lanes` lanes.
  function lanePosition(ax, az, bx, bz, t, laneIndex, lanes, laneWidth) {
    const offsets = laneOffsets(lanes, laneWidth);
    const off = offsets[Math.max(0, Math.min(offsets.length - 1, laneIndex))] || 0;
    const [ux, uz] = edgeDirection(ax, az, bx, bz);
    const px = ax + (bx - ax) * t - uz * off;
    const pz = az + (bz - az) * t + ux * off;
    return [px, pz];
  }

  // Speed compliance: clamp speed to the road's speed limit.
  // Negative speed (reverse) keeps its magnitude under the limit.
  function clampSpeed(speed, speedLimit) {
    if (!isFinite(speed)) return speed;
    const limit = isFinite(speedLimit) ? speedLimit : Infinity;
    if (speed >= 0) return Math.min(speed, limit);
    return Math.max(speed, -limit);
  }

  // Lane-change decision logic.
  // opts: {
  //   lane, lanes, speed, speedLimit,
  //   gaps: { front, rear } in the target lane (world units),
  //   cooldown, rng, params
  // }
  // Returns { change: false, reason } or { change: true, toLane, reason }.
  function decideLaneChange(opts) {
    const p = Object.assign({}, DEFAULTS, opts.params || {});
    const lanes = Math.max(1, Math.floor(opts.lanes) || 1);
    const lane = opts.lane;
    const speed = opts.speed || 0;

    // Never change lanes when the vehicle is nearly stopped.
    if (speed < p.minSpeedForChange) {
      return { change: false, reason: "too-slow" };
    }
    // Anti-oscillation cooldown after a completed change.
    if ((opts.cooldown || 0) > 0) {
      return { change: false, reason: "cooldown" };
    }
    // Need a valid target lane.
    if (lanes <= 1 || lane == null || lane < 0 || lane >= lanes - 1) {
      return { change: false, reason: "no-target-lane" };
    }
    // Random prompt: only decide to change when one occurs.
    const rng = opts.rng;
    if (!rng || rng.nextFloat() >= p.changeChance) {
      return { change: false, reason: "no-prompt" };
    }
    // Safety: both gaps in the target lane must clear the minimum.
    const gaps = opts.gaps || { front: 0, rear: 0 };
    if (!(gaps.front >= p.minGap && gaps.rear >= p.minGap)) {
      return { change: false, reason: "unsafe-gap" };
    }
    return { change: true, toLane: lane + 1, reason: "safe" };
  }

  // Initialize lane state for a vehicle spawned on an edge with
  // `lanes` lanes. Deterministic lane choice from the rng.
  function initLaneState(vehicle, lanes, rng) {
    const n = Math.max(1, Math.floor(lanes) || 1);
    vehicle.lanes = n;
    vehicle.lane = Math.floor(rng.nextFloat() * n);
    vehicle.laneTarget = null;
    vehicle.laneOffset = laneOffsets(n)[vehicle.lane] || 0;
    vehicle.laneCooldown = 0;
    return vehicle;
  }

  // Advance a vehicle's lateral lane state for one step.
  // Holds the lane when no change is in progress; moves toward the
  // target at `changeSpeed` and completes the change on arrival.
  // Returns true when a lane change was completed this step.
  function updateLaneState(vehicle, dt, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    if (vehicle.laneCooldown > 0) vehicle.laneCooldown -= dt;
    if (vehicle.laneTarget == null || vehicle.laneTarget === vehicle.lane) {
      vehicle.laneOffset = laneOffsets(vehicle.lanes || 1, p.laneWidth)[vehicle.lane] || 0;
      return false;
    }
    const offsets = laneOffsets(vehicle.lanes || 1, p.laneWidth);
    const target = offsets[vehicle.laneTarget] || 0;
    const step = p.changeSpeed * dt;
    const diff = target - vehicle.laneOffset;
    if (Math.abs(diff) <= step || (diff > 0 && step >= diff) || (diff < 0 && step >= -diff)) {
      vehicle.laneOffset = target;
      const from = vehicle.lane;
      vehicle.lane = vehicle.laneTarget;
      vehicle.laneTarget = null;
      vehicle.laneCooldown = Math.max(vehicle.laneCooldown, p.changeCooldown);
      return { completed: true, from, to: vehicle.lane };
    }
    vehicle.laneOffset += Math.sign(diff) * step;
    return false;
  }

  return {
    DEFAULTS,
    laneOffsets,
    edgeDirection,
    lateralOffset,
    lanePosition,
    clampSpeed,
    decideLaneChange,
    initLaneState,
    updateLaneState,
  };
})();
