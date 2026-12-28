// Drive America — traffic spawning and routing (task 5.1.1.1).
// Spawn points on road classes, routing along the road graph, and
// despawning at destinations. DOM-free; no lane-level behavior yet.
DA.traffic = (function () {
  "use strict";

  // Road classes eligible for traffic spawning, ordered by priority.
  const SPAWN_CLASSES = ["arterial", "collector", "local", "highway", "interstate"];

  const DEFAULTS = {
    maxVehicles: 120,          // active traffic cap
    densityPerClass: {         // target vehicles per 1000 m of road
      interstate: 4,
      highway: 5,
      arterial: 8,
      collector: 6,
      local: 4,
    },
    routeMinLength: 2,         // minimum route edges
    routeMaxLength: 12,        // maximum route edges
    despawnMargin: 400,        // world units beyond the graph to despawn
  };

  // Create a traffic manager around a road graph.
  // graph: DA.roadGraph output with nodes and edges.
  function createManager(graph, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const nodes = graph.nodes || [];
    const edges = graph.edges || [];
    // Build an adjacency list for BFS routing.
    const adj = new Map();
    for (const node of nodes) adj.set(node.id, []);
    for (const edge of edges) {
      if (!adj.has(edge.from)) adj.set(edge.from, []);
      if (!adj.has(edge.to)) adj.set(edge.to, []);
      adj.get(edge.from).push({ to: edge.to, edge });
      adj.get(edge.to).push({ to: edge.from, edge });
    }
    return {
      params: p,
      nodes,
      edges,
      adj,
      vehicles: [],
      _idCounter: 1,
    };
  }

  // Pick a spawn node on a road class, weighted by density config.
  function pickSpawnNode(manager, rng) {
    // Collect candidate nodes by class. Nodes carry a `classes` array
    // (a node can sit on multiple road classes at a merged junction).
    const byClass = new Map();
    for (const node of manager.nodes) {
      const classes = (node.classes && node.classes.length) ? node.classes : ["local"];
      for (const cls of classes) {
        if (!byClass.has(cls)) byClass.set(cls, []);
        if (!byClass.get(cls).includes(node)) byClass.get(cls).push(node);
      }
    }
    // Weight classes by their density configuration.
    const entries = [];
    let total = 0;
    for (const cls of SPAWN_CLASSES) {
      const nodes = byClass.get(cls) || [];
      if (!nodes.length) continue;
      const density = manager.params.densityPerClass[cls] || 1;
      const weight = density * nodes.length;
      entries.push({ cls, nodes, weight });
      total += weight;
    }
    if (!total) return null;
    let roll = rng.nextFloat() * total;
    for (const entry of entries) {
      roll -= entry.weight;
      if (roll <= 0) {
        const node = entry.nodes[Math.floor(rng.nextFloat() * entry.nodes.length)];
        return { node, cls: entry.cls };
      }
    }
    return null;
  }

  // BFS shortest path between two nodes; returns an edge list or null.
  // Each returned edge is normalized to the traversal direction
  // (from -> to along the route).
  function findRoute(manager, fromId, toId) {
    if (fromId === toId) return [];
    const visited = new Set([fromId]);
    const queue = [[fromId, []]];
    while (queue.length) {
      const [nodeId, path] = queue.shift();
      const neighbors = manager.adj.get(nodeId) || [];
      for (const { to, edge } of neighbors) {
        if (visited.has(to)) continue;
        // Normalize the edge to the traversal direction.
        const directed = edge.from === nodeId && edge.to === to
          ? edge
          : { from: nodeId, to: to, class: edge.class, length: edge.length, lanes: edge.lanes, speedLimit: edge.speedLimit };
        const nextPath = path.concat([directed]);
        if (to === toId) return nextPath;
        visited.add(to);
        queue.push([to, nextPath]);
      }
    }
    return null;
  }

  // Pick a destination node reachable from the spawn, with a route
  // length within the configured bounds.
  function pickDestination(manager, fromId, rng) {
    const candidates = manager.nodes.filter((n) => n.id !== fromId);
    // Try a random sample; find the first that yields a valid route.
    for (let i = 0; i < 20; i++) {
      const node = candidates[Math.floor(rng.nextFloat() * candidates.length)];
      const route = findRoute(manager, fromId, node.id);
      if (route && route.length >= manager.params.routeMinLength &&
          route.length <= manager.params.routeMaxLength) {
        return { node, route };
      }
    }
    // Fallback: nearest reachable node by Euclidean distance from the
    // spawn node, with any valid route.
    const spawn = manager.nodes.find((n) => n.id === fromId);
    const sx = spawn ? spawn.x : 0, sy = spawn ? spawn.y : 0;
    const sorted = candidates.slice().sort((a, b) =>
      Math.hypot(a.x - sx, a.y - sy) - Math.hypot(b.x - sx, b.y - sy));
    for (const node of sorted) {
      const route = findRoute(manager, fromId, node.id);
      if (route && route.length >= manager.params.routeMinLength) {
        return { node, route };
      }
    }
    return null;
  }

  // Spawn one vehicle on a random valid route.
  function spawnVehicle(manager, rng) {
    if (manager.vehicles.length >= manager.params.maxVehicles) return null;
    const spawn = pickSpawnNode(manager, rng);
    if (!spawn) return null;
    const dest = pickDestination(manager, spawn.node.id, rng);
    if (!dest) return null;
    const vehicle = {
      id: manager._idCounter++,
      position: [spawn.node.x, 0, spawn.node.y],
      heading: 0,
      speed: 0,
      route: dest.route.map((e) => ({ from: e.from, to: e.to, class: e.class })),
      routeIndex: 0,
      spawnClass: spawn.cls,
      destNode: dest.node,
      alive: true,
    };
    // Initial heading along the first route edge.
    if (vehicle.route.length) {
      const first = vehicle.route[0];
      vehicle.heading = Math.atan2(
        (first.to.y !== undefined ? first.to.y : dest.node.y) - spawn.node.y,
        -(first.to.x !== undefined ? first.to.x : dest.node.x) - spawn.node.x,
      );
    }
    manager.vehicles.push(vehicle);
    return vehicle;
  }

  // Advance a vehicle along its route. Returns true if the vehicle should
  // be despawned (route exhausted or out of bounds).
  function advanceVehicle(manager, vehicle, dt) {
    if (!vehicle.alive) return false;
    // Move along the current route edge at the vehicle's speed.
    if (vehicle.routeIndex < vehicle.route.length) {
      const seg = vehicle.route[vehicle.routeIndex];
      const toNode = manager.nodes.find((n) => n.id === seg.to);
      if (!toNode) return despawn(manager, vehicle);
      const dx = toNode.x - vehicle.position[0];
      const dz = toNode.y - vehicle.position[2];
      const len = Math.hypot(dx, dz);
      if (len < 1e-9) {
        // Reached the edge endpoint: advance to the next edge.
        vehicle.routeIndex++;
        return advanceVehicle(manager, vehicle, 0);
      }
      const ux = dx / len;
      const uz = dz / len;
      vehicle.position[0] += ux * vehicle.speed * dt;
      vehicle.position[2] += uz * vehicle.speed * dt;
      vehicle.heading = Math.atan2(ux, -uz);
      // Check arrival at the edge endpoint.
      const remX = toNode.x - vehicle.position[0];
      const remZ = toNode.y - vehicle.position[2];
      if (Math.hypot(remX, remZ) < vehicle.speed * dt) {
        vehicle.position[0] = toNode.x;
        vehicle.position[2] = toNode.y;
        vehicle.routeIndex++;
      }
    } else {
      // Route exhausted: despawn at the destination.
      return despawn(manager, vehicle);
    }
    return false;
  }

  // Mark a vehicle for despawn and remove it from the active list.
  function despawn(manager, vehicle) {
    if (!vehicle.alive) return true;
    vehicle.alive = false;
    const idx = manager.vehicles.indexOf(vehicle);
    if (idx >= 0) manager.vehicles.splice(idx, 1);
    return true;
  }

  // Main update: spawn up to the density target and advance all vehicles.
  // vehicleSpeed: function or constant speed for traffic.
  function update(manager, rng, dt, vehicleSpeed) {
    const speed = typeof vehicleSpeed === "function" ? vehicleSpeed() : (vehicleSpeed || 20);
    // Spawn until the density target is met.
    const target = Math.min(manager.params.maxVehicles, Math.round(estimateTarget(manager)));
    let spawns = 0;
    while (manager.vehicles.length < target && spawns < 5) {
      const v = spawnVehicle(manager, rng);
      if (!v) break;
      v.speed = speed * (0.8 + rng.nextFloat() * 0.4);
      spawns++;
    }
    // Advance and cull.
    const toRemove = [];
    for (const vehicle of manager.vehicles) {
      vehicle.speed = speed * (0.8 + 0.2 * Math.random());
      const despawned = advanceVehicle(manager, vehicle, dt);
      if (despawned) toRemove.push(vehicle);
    }
    for (const v of toRemove) despawn(manager, v);
    return { spawns, active: manager.vehicles.length };
  }

  // Estimate the target vehicle count from the road length and density.
  function estimateTarget(manager) {
    const lengths = new Map();
    for (const edge of manager.edges) {
      const cls = edge.class || "local";
      lengths.set(cls, (lengths.get(cls) || 0) + (edge.length || 0));
    }
    let total = 0;
    for (const [cls, len] of lengths) {
      const density = manager.params.densityPerClass[cls] || 1;
      total += (len / 1000) * density;
    }
    return total;
  }

  return {
    DEFAULTS,
    SPAWN_CLASSES,
    createManager,
    pickSpawnNode,
    findRoute,
    pickDestination,
    spawnVehicle,
    advanceVehicle,
    despawn,
    update,
    estimateTarget,
  };
})();
