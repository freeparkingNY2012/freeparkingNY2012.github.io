// DRIVE AMERICA — traffic/police.js
// Police patrol behavior (SPEC §5.2.1.1, issue #295).
// Spawns police vehicles with patrol behavior: patrol routing along the road
// graph and traffic-like driving (lane following + speed compliance). DOM-free
// and deterministic given a seed.
//
// Reuses the traffic routing helpers (adjacency, BFS, route reconstruction,
// road geometry) and the lanes module for lane positioning and speed limits.
// Non-goal (separate task #296): pursuit logic — patrol only.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.police = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    count: 3,                 // number of police patrol units
    surfaces: ['highway', 'arterial', 'local'],
    minRouteRoads: 2,
    speedLimitScale: 1.0,
    patrolRespawn: true,      // respawn a new route when a patrol completes
    lane: 0,                  // default patrol lane index (clamped per road)
  };

  const MPH_TO_MS = 0.44704;

  // Number of edges on the shortest path from start to dest (route length).
  function routeLength(pred, start, dest) {
    let n = 0, cur = dest;
    while (cur !== null && cur !== start) { n++; cur = pred.get(cur); }
    if (cur === start) n++;
    return n;
  }

  // Build a patrol route (array of road ids) for a start road, preferring a
  // destination at graph distance >= minRouteRoads. Returns null if none.
  function buildPatrolRoute(adj, allowedRoads, roadById, startRoadId, minRouteRoads, prng) {
    const pred = DA.traffic.bfsRoutes(adj, startRoadId);
    const candidates = [];
    for (const r of allowedRoads) {
      if (r.id === startRoadId) continue;
      if (pred.has(r.id)) candidates.push(r);
    }
    if (candidates.length === 0) return null;
    const far = candidates.filter((r) => routeLength(pred, startRoadId, r.id) >= minRouteRoads);
    const pool = far.length ? far : candidates;
    const dest = prng.pick(pool);
    const route = DA.traffic.reconstructRoute(pred, startRoadId, dest.id);
    if (!route || route.length < 2) return null;
    return route;
  }

  // Create a police patrol fleet bound to a road graph.
  function createPolicePatrol(network, config, seed) {
    config = config || {};
    const cfg = Object.assign({}, DEFAULTS, config);
    cfg.count = Math.max(0, Math.floor(Number(cfg.count) || 0));
    cfg.speedLimitScale = Number(cfg.speedLimitScale) || 1.0;

    const roads = (network && network.roads) ? network.roads : [];
    const roadById = new Map();
    for (const r of roads) roadById.set(r.id, r);
    const adj = DA.traffic.buildAdjacency(roads);
    const allowedRoads = roads.filter((r) => {
      const t = r.surface && r.surface.type;
      return cfg.surfaces.indexOf(t) >= 0;
    });

    const prng = DA.prng.createPRNG(seed || 'police');

    const units = [];
    let nextId = 0;

    function makeUnit() {
      if (allowedRoads.length === 0) return null;
      const startRoad = prng.pick(allowedRoads);
      const route = buildPatrolRoute(adj, allowedRoads, roadById, startRoad.id, cfg.minRouteRoads, prng);
      if (!route) return null;
      const first = roadById.get(route[0]);
      if (!first) return null;
      const lanes = DA.lanes.lanesForSurface(first.surface.type, cfg);
      const lane = DA.lanes.clampLane(cfg.lane, lanes);
      const t = prng.range(0.05, 0.95);
      const speed = DA.lanes.limitSpeed((first.speedLimit || 30) * cfg.speedLimitScale * MPH_TO_MS, first, cfg);
      const pos = DA.traffic.pointAt(first.points, t);
      // lane-following target position
      const lt = DA.lanes.laneTarget(first.points, t, lane, lanes, first.width);
      return {
        id: nextId++,
        route: route,
        roadIndex: 0,
        t: t,
        position: { x: lt.x, z: lt.z },
        speed: speed,
        lane: lane,
        lanes: lanes,
        surface: first.surface,
        distance: 0,
        lifetime: 0,
      };
    }

    // Spawn up to cfg.count police units on valid roads with patrol routes.
    function spawn() {
      let guard = 0;
      while (units.length < cfg.count && guard < cfg.count * 4 + 16) {
        const u = makeUnit();
        if (u) units.push(u);
        guard++;
      }
      return units.length;
    }

    // Advance all units along their patrol routes with traffic-like driving:
    // lane-following position and speed-limit compliance. On route completion,
    // respawn a new route to keep patrolling.
    function update(dt) {
      dt = dt || 0;
      for (let i = units.length - 1; i >= 0; i--) {
        const u = units[i];
        u.lifetime += dt;
        let remaining = u.speed * dt;
        let guard = 0;
        let done = false;
        while (remaining > 0 && u.roadIndex < u.route.length && guard < u.route.length + 2) {
          guard++;
          const road = roadById.get(u.route[u.roadIndex]);
          if (!road) { done = true; break; }
          const len = DA.traffic.roadLength(road.points);
          if (len <= 0) { u.roadIndex++; continue; }
          u.t += remaining / len;
          u.distance += remaining;
          if (u.t >= 1) {
            const leftover = (u.t - 1) * len;
            u.t = 0;
            u.roadIndex++;
            if (u.roadIndex >= u.route.length) { done = true; break; }
            remaining = leftover;
          } else {
            break;
          }
        }
        // refresh lane-following position + speed compliance on current road
        if (u.roadIndex < u.route.length) {
          const road = roadById.get(u.route[u.roadIndex]);
          if (road) {
            u.lanes = DA.lanes.lanesForSurface(road.surface.type, cfg);
            u.lane = DA.lanes.clampLane(u.lane, u.lanes);
            u.surface = road.surface;
            u.speed = DA.lanes.limitSpeed(u.speed, road, cfg);
            const lt = DA.lanes.laneTarget(road.points, u.t, u.lane, u.lanes, road.width);
            u.position.x = lt.x; u.position.z = lt.z;
          }
        }
        if (done) {
          // patrol route complete: respawn a new route to keep patrolling
          if (cfg.patrolRespawn) {
            const nu = makeUnit();
            if (nu) { units[i] = nu; }
            else units.splice(i, 1);
          } else {
            units.splice(i, 1);
          }
        }
      }
    }

    function clear() { units.length = 0; }

    return {
      spawn: spawn,
      update: update,
      clear: clear,
      get units() { return units; },
      get count() { return units.length; },
      get config() { return cfg; },
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    createPolicePatrol: createPolicePatrol,
    buildPatrolRoute: buildPatrolRoute,
    routeLength: routeLength,
  };
});
