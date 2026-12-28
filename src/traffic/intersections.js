// Drive America — intersection behavior and right-of-way (task 5.1.3.1).
// Stop/yield/go decisions on traffic-control assignments, merging and
// yielding at merges. DOM-free; no light animation.
// Relies on DA.intersections (task 2.2.2.1) for intersection data.
DA.traffic_intersections = (function () {
  "use strict";

  const DEFAULTS = {
    stopDistance: 6.0,       // distance at which a stop decision engages
    yieldDistance: 14.0,     // distance at which a yield decision engages
    stopDistanceJitter: 2.0, // per-vehicle variation on stop engage distance
    greenChance: 0.75,       // base chance a traffic light grants right-of-way
    gapTime: 1.2,            // seconds of clear gap required to enter a merge
  };

  // Control decision for one vehicle approaching an intersection:
  // "go", "yield", or "stop".
  // vehicle: { position, speed }
  // approach: { nodeId, toNode, control, rank, lanes }
  // distance: remaining distance to the intersection node
  // lightState: optional { green } override for the approach
  // rng: optional rng for deterministic light roll
  function decideControl(opts) {
    const p = Object.assign({}, DEFAULTS, opts.params || {});
    const control = opts.approach ? opts.approach.control : "yield";
    const dist = opts.distance;

    if (control === "none") return { decision: "go", control };
    if (dist == null || !isFinite(dist)) return { decision: "go", control };

    // Stop control: engage within the (jittered) stop distance.
    if (control === "stop") {
      const engage = p.stopDistance + (opts.rng ? p.stopDistanceJitter * (opts.rng.nextFloat() * 2 - 1) : 0);
      if (dist <= engage) return { decision: "stop", control };
      return { decision: "go", control };
    }
    // Yield control: engage within the yield distance.
    if (control === "yield") {
      if (dist <= p.yieldDistance) return { decision: "yield", control };
      return { decision: "go", control };
    }
    // Traffic light: pass when granted right-of-way.
    if (control === "traffic_light") {
      const granted = opts.lightState
        ? opts.lightState.green
        : (opts.rng ? opts.rng.chance(p.greenChance) : true);
      if (!granted) {
        // Not granted: treat as stop when close.
        if (dist <= p.stopDistance) return { decision: "stop", control };
        return { decision: "yield", control };
      }
      return { decision: "go", control };
    }
    return { decision: "go", control };
  }

  // Right-of-way resolution between two approaching vehicles at the same
  // intersection. Returns the vehicle id that has priority ("a" or "b"
  // style): the winner, or null for alternating (first-come wins).
  // a, b: { approach, priority } where priority may be a rank/control
  // gain from decideControl. Falls back to the intersection layer's
  // rightOfWay when the layer is provided.
  function resolveRightOfWay(vehicleA, vehicleB, layer) {
    const a = vehicleA.approach, b = vehicleB.approach;
    if (!a || !b) return vehicleA.id;
    // If a control decision already stopped one side, the stopped side
    // yields to the moving side.
    const decA = vehicleA.decision, decB = vehicleB.decision;
    if (decA === "stop" && decB !== "stop") return vehicleB.id;
    if (decB === "stop" && decA !== "stop") return vehicleA.id;
    if (decA === "yield" && decB === "go") return vehicleB.id;
    if (decB === "yield" && decA === "go") return vehicleA.id;
    // Delegate to the intersection layer's rule.
    if (layer && typeof layer.rightOfWay === "function") {
      const r = layer.rightOfWay(a, b);
      if (r === "a") return vehicleA.id;
      if (r === "b") return vehicleB.id;
    }
    // Alternating or tie: earlier arrival (distance to node) wins.
    if (vehicleA.distanceToNode != null && vehicleB.distanceToNode != null) {
      return vehicleA.distanceToNode <= vehicleB.distanceToNode ? vehicleA.id : vehicleB.id;
    }
    return vehicleA.id;
  }

  // Merge decision: whether a vehicle merging into a lane must yield.
  // opts: { gapTime, mySpeed, gapDistance, leadSpeed }
  // Returns { yield: bool, reason }.
  function decideMerge(opts) {
    const p = Object.assign({}, DEFAULTS, opts.params || {});
    const gapTime = opts.gapTime != null ? opts.gapTime : null;
    if (gapTime != null) {
      // A time-based gap is available: enter if the gap meets the
      // minimum required time at the current speeds.
      const need = p.gapTime;
      const ok = gapTime >= need - 1e-9;
      return ok
        ? { yield: false, reason: "gap-ok" }
        : { yield: true, reason: "gap-too-small" };
    }
    if (opts.gapDistance != null) {
      const need = (opts.mySpeed || 0) * p.gapTime;
      return opts.gapDistance >= need - 1e-9
        ? { yield: false, reason: "gap-ok" }
        : { yield: true, reason: "gap-too-small" };
    }
    return { yield: true, reason: "no-gap-data" };
  }

  // Intersection state tracker for a fleet of vehicles. Holds the
  // decision state per vehicle approaching an intersection, so that
  // stop/yield/go decisions are stable across frames and deadlock is
  // avoided via alternating priority.
  function createIntersectionController(layer, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      params: p,
      layer: layer || null,
      _pending: new Map(), // nodeId -> [vehicleIds] waiting
      _turn: 0,
      // Decide for one vehicle near an intersection.
      // vehicle: { id, position, speed, approach, distance }
      decide(vehicle, rng) {
        const dec = decideControl({
          approach: vehicle.approach,
          distance: vehicle.distance,
          rng,
          params: this.params,
        });
        const key = vehicle.approach ? vehicle.approach.nodeId : null;
        if (key == null) return dec;
        // Track who is waiting at this junction for right-of-way.
        if (dec.decision === "stop") {
          if (!this._pending.has(key)) this._pending.set(key, []);
          if (!this._pending.get(key).includes(vehicle.id)) {
            this._pending.get(key).push(vehicle.id);
          }
        } else if (dec.decision === "go") {
          const queue = this._pending.get(key);
          if (queue) {
            const idx = queue.indexOf(vehicle.id);
            if (idx >= 0) queue.splice(idx, 1);
          }
        }
        return dec;
      },
      // Resolve priority between two vehicles at the same junction.
      priority(vehicleA, vehicleB) {
        return resolveRightOfWay(vehicleA, vehicleB, this.layer);
      },
      // Alternating grant for deadlocked alternating junctions.
      grantAlternating(key) {
        const queue = this._pending.get(key);
        if (!queue || !queue.length) return null;
        const v = this._turn % queue.length;
        this._turn++;
        return queue[v];
      },
      // Current waiters at a junction.
      waiting(key) {
        return (this._pending.get(key) || []).slice();
      },
      reset() {
        this._pending.clear();
        this._turn = 0;
      },
    };
  }

  // Advance a vehicle that is stopped at an intersection: releases the
  // stop once the junction is clear (no conflicting waiters ahead).
  // Returns { released: bool }.
  function advanceStopped(controller, vehicle, dt) {
    if (vehicle.decision !== "stop") return { released: false };
    const key = vehicle.approach ? vehicle.approach.nodeId : null;
    if (key == null) return { released: false };
    const queue = controller.waiting(key);
    const idx = queue.indexOf(vehicle.id);
    if (idx === 0) {
      // First in line and no other decision-makers at the junction:
      // release the stop.
      const other = queue.filter((id) => id !== vehicle.id);
      if (!other.length) {
        controller.reset();
        return { released: true };
      }
    }
    return { released: false };
  }

  return {
    DEFAULTS,
    decideControl,
    resolveRightOfWay,
    decideMerge,
    createIntersectionController,
    advanceStopped,
  };
})();
