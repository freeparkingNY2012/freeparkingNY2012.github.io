// DRIVE AMERICA — traffic/intersections.js
// Intersection behavior and right-of-way (SPEC §5.1.3.1, issue #293).
// Stop/yield/go on control assignments, merging and yielding at merges, and
// right-of-way coordination. DOM-free and deterministic.
//
// Model: an intersection has a set of APPROACHES (directed entries). Each
// approach has a control assignment: 'stop', 'yield', or 'go'. Approaches are
// grouped into opposite pairs (traveling toward each other along the same
// line); non-opposite approaches CONFLICT (their paths through the intersection
// cross). A vehicle may enter the intersection zone only when no conflicting
// approach is already in the zone — this guarantees no collisions in reference
// scenarios. 'stop' requires a full stop before proceeding; 'yield' and 'go'
// proceed when the zone is clear but yield to vehicles already in the zone.
//
// Non-goal (separate): traffic-light animation rendering.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.trafficIntersections = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    mergeMinGap: 2.0,        // m — minimum gap to merge into mainline traffic
    oppositeDot: -0.9,        // dot below this => approaches are opposite
  };

  // Right-of-way priority by control. Higher wins.
  function rightOfWayPriority(control) {
    if (control === 'go') return 3;
    if (control === 'yield') return 2;
    return 1; // 'stop'
  }

  // Unit tangent of a road at the point nearest (x,z). Returns {x, z}.
  function roadTangentAt(road, x, z) {
    const pts = road.points;
    let best = null, bestD = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][2];
      const bx = pts[i + 1][0], bz = pts[i + 1][2];
      const dx = bx - ax, dz = bz - az;
      const len2 = dx * dx + dz * dz || 1e-9;
      let t = ((x - ax) * dx + (z - az) * dz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ax + dx * t, cz = az + dz * t;
      const d = (cx - x) * (cx - x) + (cz - z) * (cz - z);
      if (d < bestD) { bestD = d; best = { x: cx, z: cz, i: i, t: t }; }
    }
    if (!best) return { x: 1, z: 0 };
    const ax = pts[best.i][0], az = pts[best.i][2];
    const bx = pts[best.i + 1][0], bz = pts[best.i + 1][2];
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz) || 1e-9;
    return { x: dx / len, z: dz / len };
  }

  // Build approaches (one per direction) for each road at an intersection.
  // Returns [{ id, roadId, dir:{x,z}, control:null }]. id is '<roadId>:<+|->'.
  function buildApproaches(intersection, roads) {
    const out = [];
    const roadById = new Map();
    for (const r of (roads || [])) roadById.set(r.id, r);
    for (const rid of intersection.roads) {
      const road = roadById.get(rid);
      if (!road) continue;
      const tan = roadTangentAt(road, intersection.x, intersection.z);
      out.push({ id: rid + ':+', roadId: rid, dir: { x: tan.x, z: tan.z }, control: null });
      out.push({ id: rid + ':-', roadId: rid, dir: { x: -tan.x, z: -tan.z }, control: null });
    }
    return out;
  }

  // True if two approach directions are opposite (traveling toward each other).
  function opposite(a, b, opts) {
    const thr = (opts && opts.oppositeDot != null) ? opts.oppositeDot : DEFAULTS.oppositeDot;
    const dot = a.dir.x * b.dir.x + a.dir.z * b.dir.z;
    return dot < thr;
  }

  // Build a conflict map: approachId -> Set of conflicting approachIds.
  // Two approaches conflict unless they are opposite.
  function conflictMatrix(approaches, opts) {
    const map = new Map();
    for (const a of approaches) map.set(a.id, new Set());
    for (let i = 0; i < approaches.length; i++) {
      for (let j = i + 1; j < approaches.length; j++) {
        const a = approaches[i], b = approaches[j];
        if (opposite(a, b, opts)) continue;
        map.get(a.id).add(b.id);
        map.get(b.id).add(a.id);
      }
    }
    return map;
  }

  // Deterministically assign controls to approaches. Opposite approaches share
  // a control (they form one stream). Controls cycle go/stop/yield by pair.
  function assignControls(approaches, options) {
    options = options || {};
    const pattern = options.pattern || ['go', 'stop', 'yield'];
    const unassigned = approaches.map((a) => a.id);
    const byId = new Map(approaches.map((a) => [a.id, a]));
    let pairIdx = 0;
    while (unassigned.length) {
      const id = unassigned.shift();
      const a = byId.get(id);
      let partner = null;
      for (let k = 0; k < unassigned.length; k++) {
        if (opposite(a, byId.get(unassigned[k]), options)) { partner = unassigned[k]; unassigned.splice(k, 1); break; }
      }
      const control = pattern[pairIdx % pattern.length];
      pairIdx++;
      a.control = control;
      if (partner) byId.get(partner).control = control;
    }
    return approaches;
  }

  // Pure right-of-way decision (rule only, no state). Useful for testing the
  // rule in isolation. ctx = { control, inZone, conflictsInZone, hasStopped }.
  // Returns 'stop' | 'yield' | 'go'.
  function decideIntersection(ctx) {
    const control = ctx.control;
    if (ctx.inZone) return 'go';
    const conflictInZone = !!ctx.conflictsInZone;
    if (control === 'stop') {
      return ctx.hasStopped ? (conflictInZone ? 'stop' : 'go') : 'stop';
    }
    return conflictInZone ? 'yield' : 'go';
  }

  // Merge decision: yield to mainline traffic when the gap is too small.
  // ctx = { gap, minGap }. Returns 'yield' | 'go'.
  function decideMerge(ctx) {
    const minGap = ctx.minGap != null ? ctx.minGap : DEFAULTS.mergeMinGap;
    const gap = ctx.gap;
    if (gap == null || !Number.isFinite(gap)) return 'go';
    return gap < minGap ? 'yield' : 'go';
  }

  // Stateful intersection controller. Tracks which approaches are currently in
  // the zone and per-approach stop state, enforcing right-of-way so that no two
  // conflicting approaches occupy the zone at the same time.
  function createIntersectionController(approaches, options) {
    options = options || {};
    const cfg = Object.assign({}, DEFAULTS, options);
    const controls = new Map();
    const conflicts = conflictMatrix(approaches, cfg);
    for (const a of approaches) controls.set(a.id, a.control || 'yield');

    const zone = new Set();
    const stopped = new Map();

    function controlOf(id) { return controls.get(id); }
    function conflictsOf(id) { return conflicts.get(id) || new Set(); }

    // Update control assignments at runtime (e.g. sync from a traffic signal).
    function setControls(map) {
      for (const a of approaches) {
        const c = map && map.get ? map.get(a.id) : (map && map[a.id]);
        if (c) controls.set(a.id, c);
      }
    }

    function decide(id) {
      const control = controlOf(id);
      if (zone.has(id)) return 'go';
      let conflictInZone = false;
      for (const c of conflictsOf(id)) { if (zone.has(c)) { conflictInZone = true; break; } }
      return decideIntersection({ control: control, inZone: false, conflictsInZone: conflictInZone, hasStopped: stopped.get(id) === true });
    }

    function enter(id) { zone.add(id); }
    function exit(id) { zone.delete(id); }
    function markStopped(id) { stopped.set(id, true); }
    function reset() { zone.clear(); stopped.clear(); }
    function inZone(id) { return zone.has(id); }
    function zoneCount() { return zone.size; }

    return {
      controls: controls,
      conflicts: conflicts,
      decide: decide,
      enter: enter,
      exit: exit,
      markStopped: markStopped,
      setControls: setControls,
      reset: reset,
      inZone: inZone,
      zoneCount: zoneCount,
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    rightOfWayPriority: rightOfWayPriority,
    roadTangentAt: roadTangentAt,
    buildApproaches: buildApproaches,
    opposite: opposite,
    conflictMatrix: conflictMatrix,
    assignControls: assignControls,
    decideIntersection: decideIntersection,
    decideMerge: decideMerge,
    createIntersectionController: createIntersectionController,
  };
});
