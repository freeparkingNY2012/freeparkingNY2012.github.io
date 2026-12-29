// DRIVE AMERICA — traffic/traffic.js
// Traffic spawning and routing (SPEC §5.1.1.1, issue #291).
// Spawns vehicles on road classes, routes them along the road graph, and despawns
// them at their destinations. DOM-free and deterministic given a seed.
//
// This module handles SPAWN + ROUTING + DESPAWN only. Lane-level behavior
// (lane following, lane changes) and intersection right-of-way are separate
// tasks (#292, #293).
//
// Routing model: roads are the graph vertices. Two roads are ADJACENT when they
// share an endpoint (an intersection node). A route is a sequence of road ids
// where consecutive roads are adjacent. Routes are found with BFS. Vehicles
// travel forward along each road in the route; when they reach the end of a
// road they advance to the next road, and despawn when the route is exhausted.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.traffic = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Total length of a polyline road (points: [[x,0,z], ...]).
  function roadLength(points) {
    let L = 0;
    for (let i = 0; i < points.length - 1; i++) {
      L += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][2] - points[i][2]);
    }
    return L;
  }

  // Position at parameter t in [0,1] along a polyline road. Returns {x, z}.
  function pointAt(points, t) {
    const segs = points.length - 1;
    if (segs <= 0) return { x: points[0][0], z: points[0][2] };
    if (t <= 0) return { x: points[0][0], z: points[0][2] };
    if (t >= 1) return { x: points[segs][0], z: points[segs][2] };
    // walk segments by arc length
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
        };
      }
      target -= lens[i];
    }
    return { x: points[segs][0], z: points[segs][2] };
  }

  // Heading (yaw, radians, +z = 0, matching the world's atan2(dz,dx)) of the
  // polyline at parameter t in [0,1]. Used to orient rendered traffic vehicles.
  function roadYawAt(points, t) {
    const segs = points.length - 1;
    if (segs <= 0) return 0;
    if (t <= 0) {
      const a = points[0], b = points[1];
      return Math.atan2(b[2] - a[2], b[0] - a[0]);
    }
    if (t >= 1) {
      const a = points[segs - 1], b = points[segs];
      return Math.atan2(b[2] - a[2], b[0] - a[0]);
    }
    let total = 0;
    const lens = new Array(segs);
    for (let i = 0; i < segs; i++) {
      lens[i] = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][2] - points[i][2]);
      total += lens[i];
    }
    let target = t * total;
    for (let i = 0; i < segs; i++) {
      if (target <= lens[i] || i === segs - 1) {
        const a = points[i], b = points[i + 1];
        return Math.atan2(b[2] - a[2], b[0] - a[0]);
      }
      target -= lens[i];
    }
    return 0;
  }

  // Endpoint key matching the network's nodeKey so shared intersection nodes
  // group roads correctly. Rounds to 0.1 to absorb float drift.
  function endpointKey(x, z) { return x.toFixed(1) + ',' + z.toFixed(1); }

  // World-space position of a traffic vehicle accounting for its lane offset
  // from the road centerline. Uses the lanes module's frameAt + laneOffset.
  // Falls back to the centerline if the lanes module is unavailable.
  function lanePosition(road, t, lane) {
    const pos = pointAt(road.points, t);
    if (typeof DA === 'undefined' || !DA.lanes || lane == null || lane < 0) {
      return { x: pos.x, z: pos.z };
    }
    const numLanes = DA.lanes.lanesForSurface(road.surface && road.surface.type);
    const off = DA.lanes.laneOffset(lane, numLanes, road.width || 12);
    if (off === 0) return { x: pos.x, z: pos.z };
    const fr = DA.lanes.frameAt(road.points, t);
    return { x: pos.x + fr.nx * off, z: pos.z + fr.nz * off };
  }

  // Build a road adjacency map from a set of roads. Returns
  // Map<roadId, Set<roadId>> — the roads directly reachable from each road via a
  // shared endpoint. Roads with no shared endpoint (isolated) map to an empty set.
  function buildAdjacency(roads) {
    const adj = new Map();
    const endpointMap = new Map(); // key -> Set<roadId>
    for (const r of roads) adj.set(r.id, new Set());
    for (const r of roads) {
      const pts = r.points;
      if (!pts || pts.length < 2) continue;
      const keys = [endpointKey(pts[0][0], pts[0][2]), endpointKey(pts[pts.length - 1][0], pts[pts.length - 1][2])];
      for (const k of keys) {
        if (!endpointMap.has(k)) endpointMap.set(k, new Set());
        endpointMap.get(k).add(r.id);
      }
    }
    for (const [k, set] of endpointMap) {
      if (set.size < 2) continue;
      for (const id of set) {
        for (const other of set) {
          if (other !== id) adj.get(id).add(other);
        }
      }
    }
    return adj;
  }

  // BFS over the road adjacency. Returns a map roadId -> predecessor roadId
  // (the road reached immediately before it on the shortest path from start).
  // `start` itself has predecessor null.
  function bfsRoutes(adj, start) {
    const pred = new Map([[start, null]]);
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      const neighbors = adj.get(cur);
      if (!neighbors) continue;
      for (const nb of neighbors) {
        if (!pred.has(nb)) {
          pred.set(nb, cur);
          queue.push(nb);
        }
      }
    }
    return pred;
  }

  // Reconstruct a route (array of road ids) from a BFS predecessor map, from
  // `dest` back to `start`. Returns null if dest is unreachable from start.
  function reconstructRoute(pred, start, dest) {
    if (!pred.has(dest)) return null;
    const route = [];
    let cur = dest;
    while (cur !== null) {
      route.push(cur);
      if (cur === start) break;
      cur = pred.get(cur);
    }
    route.reverse();
    return route;
  }

  // Default traffic configuration. Mirrors the config schema traffic section.
  const TRAFFIC_DEFAULTS = {
    density: 0.5,            // 0..1 — fraction of maxVehicles to target
    maxVehicles: 60,         // hard cap on active vehicles
    surfaces: ['highway', 'arterial', 'local'], // road classes to spawn on
    minRouteRoads: 2,        // routes must span at least this many roads
    speedLimitScale: 1.0,    // multiplier on road speedLimit (mph -> m/s later)
    maxLifetime: 600,        // safety despawn after this many seconds
  };

  // Create a traffic system bound to a road graph (an object with a `roads`
  // array; `nodes` is optional — adjacency is built from shared endpoints).
  // config overrides TRAFFIC_DEFAULTS. seed makes spawning deterministic.
  function createTrafficSystem(network, config, seed) {
    config = config || {};
    const cfg = Object.assign({}, TRAFFIC_DEFAULTS, config);
    cfg.density = Math.max(0, Math.min(1, Number(cfg.density) || 0));
    cfg.maxVehicles = Math.max(0, Math.floor(Number(cfg.maxVehicles) || 0));
    cfg.speedLimitScale = Number(cfg.speedLimitScale) || 1.0;
    cfg.maxLifetime = Math.max(1, Number(cfg.maxLifetime) || 600);

    const roads = (network && network.roads) ? network.roads : [];
    const roadById = new Map();
    for (const r of roads) roadById.set(r.id, r);
    const adj = buildAdjacency(roads);

    // Roads eligible for spawning, filtered by configured surface classes.
    const allowedRoads = roads.filter((r) => {
      const t = r.surface && r.surface.type;
      return cfg.surfaces.indexOf(t) >= 0;
    });

    // mph -> m/s conversion factor.
    const MPH_TO_MS = 0.44704;

    let prng = (typeof DA !== 'undefined' && DA.prng)
      ? DA.prng.createPRNG(seed || 'traffic')
      : { next: Math.random, range: (a, b) => a + Math.random() * (b - a), pick: (arr) => arr[Math.floor(Math.random() * arr.length)], chance: (p) => Math.random() < p };

    const vehicles = [];
    let nextId = 0;
    let spawnBudget = 0; // deterministic spawn attempts consumed this spawn() call

    function targetCount() {
      return Math.min(cfg.maxVehicles, Math.round(cfg.density * cfg.maxVehicles));
    }

    // Build a route from a start road to a destination road. Prefers a
    // destination at graph distance >= minRouteRoads; falls back to the farthest
    // reachable road. Returns null if no non-trivial route exists.
    function buildRoute(startRoadId) {
      const pred = bfsRoutes(adj, startRoadId);
      // candidate destinations: reachable roads of an allowed surface, excluding start
      const candidates = [];
      for (const r of allowedRoads) {
        if (r.id === startRoadId) continue;
        if (pred.has(r.id)) candidates.push(r);
      }
      if (candidates.length === 0) return null;
      // pick a destination at distance >= minRouteRoads if any, else the farthest
      const far = candidates.filter((r) => routeLength(pred, startRoadId, r.id) >= cfg.minRouteRoads);
      const pool = far.length ? far : candidates;
      const dest = prng.pick(pool);
      const route = reconstructRoute(pred, startRoadId, dest.id);
      if (!route || route.length < 2) return null;
      return route;
    }

    function routeLength(pred, start, dest) {
      let n = 0, cur = dest;
      while (cur !== null && cur !== start) { n++; cur = pred.get(cur); }
      if (cur === start) n++; // include start
      return n;
    }

    function spawnOne() {
      if (allowedRoads.length === 0) return false;
      // pick a spawn road
      const startRoad = prng.pick(allowedRoads);
      const route = buildRoute(startRoad.id);
      if (!route) return false; // spawn starvation guard: skip if no route
      const startRoadObj = roadById.get(route[0]);
      if (!startRoadObj) return false;
      const len = roadLength(startRoadObj.points) || 1;
      const t = prng.range(0.05, 0.95);
      const pos = pointAt(startRoadObj.points, t);
      // per-vehicle speed factor (75..125% of the road limit) so traffic
      // doesn't move in lockstep and faster/slower cars create passing.
      const speedFactor = 0.75 + prng.range(0, 0.5);
      const speed = Math.max(1, (startRoadObj.speedLimit || 30) * cfg.speedLimitScale * speedFactor * MPH_TO_MS);
      // pick a lane for this road's surface class so vehicles spread across
      // the road instead of all driving on the centerline.
      const numLanes = (typeof DA !== 'undefined' && DA.lanes)
        ? DA.lanes.lanesForSurface(startRoadObj.surface && startRoadObj.surface.type)
        : 1;
      const lane = numLanes > 1 ? Math.floor(prng.next() * numLanes) : 0;
      // lane follower for overtaking/lane-change decisions; laneVisual is
      // eased toward the target lane so changes look smooth, not instant.
      const follower = (typeof DA !== 'undefined' && DA.lanes) ? DA.lanes.createLaneFollower() : null;
      if (follower) follower.setLane(lane, numLanes);
      const v = {
        id: nextId++,
        route: route,
        roadIndex: 0,
        t: t,
        lane: lane,
        laneVisual: lane,
        follower: follower,
        position: { x: pos.x, z: pos.z },
        speed: speed,
        baseSpeed: speed,
        surface: startRoadObj.surface,
        yaw: roadYawAt(startRoadObj.points, t),
        distance: 0,
        lifetime: 0,
      };
      vehicles.push(v);
      return true;
    }

    // Spawn vehicles up to the configured target count. Deterministic: repeats
    // with the same network + config + seed produce the same vehicle set.
    function spawn() {
      const target = targetCount();
      let guard = 0;
      while (vehicles.length < target && guard < target * 4 + 16) {
        if (!spawnOne()) guard++; // starvation: count the attempt
        guard++;
      }
      return vehicles.length;
    }

    // Advance all vehicles along their routes. Despawn at route completion,
    // on lifetime overflow, or if a road in the route is missing from the graph.
    function update(dt) {
      dt = dt || 0;
      for (let i = vehicles.length - 1; i >= 0; i--) {
        const v = vehicles[i];
        v.lifetime += dt;
        if (v.lifetime > cfg.maxLifetime) { vehicles.splice(i, 1); continue; }

        // Neighbors on the same road (used for both lane changes and
        // car-following). Compute once per vehicle per update.
        let neighbors = [];
        const road0 = roadById.get(v.route[v.roadIndex]);
        if (road0) {
          const myDist = v.t * roadLength(road0.points);
          for (let j = 0; j < vehicles.length; j++) {
            const other = vehicles[j];
            if (other === v || other.roadIndex !== v.roadIndex) continue;
            const or = roadById.get(other.route[other.roadIndex]);
            if (!or || or.id !== road0.id) continue;
            const od = other.t * roadLength(or.points);
            if (Math.abs(od - myDist) < 60) {
              neighbors.push({ distance: od, lane: other.lane, speed: other.speed });
            }
          }

          // Car-following: if a vehicle ahead in the same lane is within the
          // safe gap, cap this vehicle's speed so it doesn't drive through
          // the car in front. Simple gap-based model: target speed scales
          // with the gap down to the leader's speed.
          const numLanes0 = DA.lanes.lanesForSurface(road0.surface && road0.surface.type);
          let leader = null;
          for (let k = 0; k < neighbors.length; k++) {
            const nb = neighbors[k];
            if (nb.lane !== v.lane) continue;
            if (nb.distance > v.t * roadLength(road0.points)) {
              if (!leader || nb.distance < leader.distance) leader = nb;
            }
          }
          if (leader) {
            const myDist2 = v.t * roadLength(road0.points);
            const gap = leader.distance - myDist2;
            const minGap = 3.0;                 // m, static safe distance
            const safeGap = minGap + v.speed * 0.6; // reaction distance
            if (gap < safeGap && gap > -2) {
              const target = Math.max(1, leader.speed * Math.min(1, gap / safeGap));
              if (target < v.speed) v.speed = target;
            } else {
              // leader is far / gone: ease back toward cruising speed
              v.speed += (v.baseSpeed - v.speed) * Math.min(1, dt * 0.8);
            }
          } else {
            // no leader in lane: ease back toward cruising speed
            v.speed += (v.baseSpeed - v.speed) * Math.min(1, dt * 0.8);
          }

          // Lane-change decisions using the same neighbor set.
          if (v.follower) {
            const numLanes = DA.lanes.lanesForSurface(road0.surface && road0.surface.type);
            const dec = v.follower.decide({
              currentLane: v.lane, lanes: numLanes,
              myDistance: myDist, mySpeed: v.speed, neighbors: neighbors,
            });
            if (dec.change) v.lane = dec.toLane;
          }
        }
        // ease the visual lane toward the target lane
        if (v.laneVisual !== v.lane) {
          v.laneVisual += (v.lane - v.laneVisual) * Math.min(1, dt * 2.0);
          if (Math.abs(v.laneVisual - v.lane) < 0.02) v.laneVisual = v.lane;
        }

        let remaining = v.speed * dt;
        let guard = 0;
        let despawn = false;
        while (remaining > 0 && v.roadIndex < v.route.length && guard < v.route.length + 2) {
          guard++;
          const road = roadById.get(v.route[v.roadIndex]);
          if (!road) { despawn = true; break; }
          const len = roadLength(road.points);
          if (len <= 0) { v.roadIndex++; continue; }
          v.t += remaining / len;
          v.distance += remaining;
          if (v.t >= 1) {
            // reached the end of this road; carry the leftover distance forward
            const leftover = (v.t - 1) * len;
            v.t = 0;
            v.roadIndex++;
            if (v.roadIndex >= v.route.length) { despawn = true; break; } // route done -> despawn
            remaining = leftover;
          } else {
            const pos = pointAt(road.points, v.t);
            v.position.x = pos.x; v.position.z = pos.z;
            v.surface = road.surface;
            break;
          }
        }
        if (despawn) { vehicles.splice(i, 1); continue; }
        // refresh position on the current road segment (with lane offset)
        if (v.roadIndex < v.route.length) {
          const road = roadById.get(v.route[v.roadIndex]);
          if (road) {
            const pos = lanePosition(road, v.t, v.laneVisual);
            v.position.x = pos.x; v.position.z = pos.z;
            v.surface = road.surface;
            v.yaw = roadYawAt(road.points, v.t);
          }
        }
      }
    }

    function clear() { vehicles.length = 0; }
    function setSeed(s) { prng = (typeof DA !== 'undefined' && DA.prng) ? DA.prng.createPRNG(s || 'traffic') : prng; }
    // Update density / maxVehicles / speedLimitScale at runtime (used by the
    // settings screen); the next spawn() call rebalances the vehicle count.
    function setConfig(opts) {
      opts = opts || {};
      if (opts.density != null) cfg.density = Math.max(0, Math.min(1, Number(opts.density) || 0));
      if (opts.maxVehicles != null) cfg.maxVehicles = Math.max(0, Math.floor(Number(opts.maxVehicles) || 0));
      if (opts.speedLimitScale != null) cfg.speedLimitScale = Number(opts.speedLimitScale) || 1.0;
    }

    return {
      spawn: spawn,
      update: update,
      clear: clear,
      setSeed: setSeed,
      setConfig: setConfig,
      get vehicles() { return vehicles; },
      get count() { return vehicles.length; },
      get targetCount() { return targetCount(); },
      get config() { return cfg; },
      // exposed for testing / inspection
      _adj: adj,
      _roadById: roadById,
      _allowedRoads: allowedRoads,
    };
  }

  return {
    TRAFFIC_DEFAULTS: TRAFFIC_DEFAULTS,
    createTrafficSystem: createTrafficSystem,
    buildAdjacency: buildAdjacency,
    bfsRoutes: bfsRoutes,
    reconstructRoute: reconstructRoute,
    roadLength: roadLength,
    pointAt: pointAt,
    roadYawAt: roadYawAt,
  };
});
