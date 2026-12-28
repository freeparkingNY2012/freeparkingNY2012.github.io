// Drive America — police patrol behavior (task 5.2.1.1).
// Spawns police vehicles with patrol routes over the road graph and
// traffic-like driving during patrol. No pursuit logic yet; DOM-free.
DA.traffic_police = (function () {
  "use strict";

  const DEFAULTS = {
    maxPolice: 8,              // active police cap
    patrolRouteLength: 6,      // edges per patrol route
    policeSpeedLimit: 75,      // patrol speed cap
    patrolSpeed: 45,           // base patrol speed
    patrolSpawnInterval: 8.0,  // seconds between spawn attempts
  };

  // Create a police fleet manager around a traffic manager's graph.
  // Reuses the traffic manager's nodes/edges/adj for routing.
  function createPolice(manager, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      params: p,
      vehicles: [],
      _idCounter: 1,
      _timer: 0,
    };
  }

  // Pick a patrol route: a random walk of `routeLength` edges starting
  // from a class-weighted spawn node. Returns { route, start, end }.
  function pickPatrolRoute(manager, rng, routeLength) {
    const nodes = manager.nodes;
    if (!nodes.length) return null;
    // Prefer higher-class roads for patrols; weight by class rank.
    const RANK = { interstate: 5, highway: 4, arterial: 3, collector: 2, local: 1 };
    const weighted = [];
    let total = 0;
    for (const node of nodes) {
      const classes = (node.classes && node.classes.length) ? node.classes : ["local"];
      let rank = 0;
      for (const c of classes) rank = Math.max(rank, RANK[c] || 1);
      const w = rank;
      weighted.push({ node, w });
      total += w;
    }
    if (!total) return null;
    let roll = rng.nextFloat() * total;
    let start = weighted[0].node;
    for (const entry of weighted) {
      roll -= entry.w;
      if (roll <= 0) {
        start = entry.node;
        break;
      }
    }
    // Random walk along the adjacency list, avoiding immediate backtracking.
    const route = [];
    let cur = start;
    let prevEdge = null;
    for (let i = 0; i < routeLength; i++) {
      const neighbors = manager.adj.get(cur.id) || [];
      const options = neighbors.filter((n) => n.edge !== prevEdge);
      const pool = options.length ? options : neighbors;
      if (!pool.length) break;
      const next = pool[Math.floor(rng.nextFloat() * pool.length)];
      const edge = next.edge;
      const directed = edge.from === cur.id && edge.to === next.to
        ? edge
        : { from: cur.id, to: next.to, class: edge.class, length: edge.length, lanes: edge.lanes, speedLimit: edge.speedLimit };
      route.push(directed);
      prevEdge = edge;
      cur = manager.nodes.find((n) => n.id === next.to) || cur;
    }
    if (route.length < 2) return null;
    return { route, start, end: cur };
  }

  // Spawn one police vehicle on a patrol route.
  // The vehicle is traffic-like: same fields as traffic vehicles, plus
  // `police: true`, patrol state, and a speed within patrol limits.
  function spawnPolice(police, manager, rng) {
    if (police.vehicles.length >= police.params.maxPolice) return null;
    const patrol = pickPatrolRoute(manager, rng, police.params.patrolRouteLength);
    if (!patrol) return null;
    const startNode = patrol.start;
    const vehicle = {
      id: police._idCounter++,
      police: true,
      position: [startNode.x, 0, startNode.y],
      heading: 0,
      speed: police.params.patrolSpeed * (0.85 + rng.nextFloat() * 0.3),
      route: patrol.route.map((e) => ({ from: e.from, to: e.to, class: e.class, lanes: e.lanes, speedLimit: e.speedLimit })),
      routeIndex: 0,
      spawnClass: startNode.classes && startNode.classes.length ? startNode.classes[0] : "local",
      destNode: patrol.end,
      alive: true,
      patrolTime: 0,
      lane: 0,
      lanes: (patrol.route[0] && patrol.route[0].lanes) || 2,
      laneTarget: null,
      laneOffset: 0,
      laneCooldown: 0,
    };
    if (vehicle.route.length) {
      const toNode = manager.nodes.find((n) => n.id === vehicle.route[0].to);
      if (toNode) {
        vehicle.heading = Math.atan2(toNode.y - startNode.y, -(toNode.x - startNode.x));
      }
    }
    police.vehicles.push(vehicle);
    return vehicle;
  }

  // Advance a police vehicle along its patrol route, driving within
  // traffic rules (speed respects the road limit, capped at the patrol
  // cap). Returns true when the route is exhausted (needs re-route).
  function advancePatrol(police, vehicle, manager, dt) {
    if (!vehicle.alive) return false;
    vehicle.patrolTime += dt;
    if (vehicle.routeIndex >= vehicle.route.length) return true;
    const seg = vehicle.route[vehicle.routeIndex];
    const toNode = manager.nodes.find((n) => n.id === seg.to);
    if (!toNode) return true;
    const limit = Math.min(police.params.policeSpeedLimit, seg.speedLimit || police.params.policeSpeedLimit);
    vehicle.speed = Math.max(0, Math.min(vehicle.speed, limit));
    const dx = toNode.x - vehicle.position[0];
    const dz = toNode.y - vehicle.position[2];
    const len = Math.hypot(dx, dz);
    if (len < 1e-9) {
      vehicle.routeIndex++;
      return advancePatrol(police, vehicle, manager, 0);
    }
    const ux = dx / len;
    const uz = dz / len;
    vehicle.position[0] += ux * vehicle.speed * dt;
    vehicle.position[2] += uz * vehicle.speed * dt;
    vehicle.heading = Math.atan2(ux, -uz);
    const remX = toNode.x - vehicle.position[0];
    const remZ = toNode.y - vehicle.position[2];
    if (Math.hypot(remX, remZ) < vehicle.speed * dt) {
      vehicle.position[0] = toNode.x;
      vehicle.position[2] = toNode.y;
      vehicle.routeIndex++;
    }
    return false;
  }

  // Re-route a finished patrol: replace the vehicle's route with a fresh
  // one starting from its current position. Returns the vehicle.
  function reroute(police, vehicle, manager, rng) {
    const node = manager.nodes.find((n) =>
      Math.abs(n.x - vehicle.position[0]) < 1e-6 && Math.abs(n.y - vehicle.position[2]) < 1e-6);
    const start = node || manager.nodes[Math.floor(rng.nextFloat() * manager.nodes.length)];
    if (!start) return vehicle;
    const patrol = pickPatrolRoute(manager, rng, police.params.patrolRouteLength);
    if (!patrol) return vehicle;
    vehicle.route = patrol.route.map((e) => ({ from: e.from, to: e.to, class: e.class, lanes: e.lanes, speedLimit: e.speedLimit }));
    vehicle.routeIndex = 0;
    vehicle.destNode = patrol.end;
    vehicle.lanes = (vehicle.route[0] && vehicle.route[0].lanes) || vehicle.lanes || 2;
    return vehicle;
  }

  // Main update: spawn police up to the cap on an interval, advance all
  // patrols, and re-route exhausted ones. Lane state advances like
  // traffic (lanes.js) but police hold their lane during patrol.
  function update(police, manager, rng, dt, lanesModule) {
    police._timer -= dt;
    // Spawn until the cap, respecting the spawn interval.
    while (police.vehicles.length < police.params.maxPolice) {
      if (police._timer > 0) break;
      const v = spawnPolice(police, manager, rng);
      if (!v) break;
      police._timer = police.params.patrolSpawnInterval;
    }
    // Advance and re-route.
    for (const vehicle of police.vehicles) {
      const exhausted = advancePatrol(police, vehicle, manager, dt);
      if (exhausted) reroute(police, vehicle, manager, rng);
      if (lanesModule) {
        lanesModule.updateLaneState(vehicle, dt, police.params.laneParams);
      }
    }
    return { active: police.vehicles.length };
  }

  return {
    DEFAULTS,
    createPolice,
    pickPatrolRoute,
    spawnPolice,
    advancePatrol,
    reroute,
    update,
  };
})();
