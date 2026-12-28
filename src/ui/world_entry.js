// Drive America — world entry and driving session start (task 6.1.4.1).
// Seed entry, world generation start, chunk streaming warm-up, and the
// session transition. Spawns the session at a valid road position and
// is repeatable for the same seed. DOM-free.
DA.ui_world_entry = (function () {
  "use strict";

  const DEFAULTS = {
    chunkSize: 64,
    radiusChunks: 3,
    unloadMargin: 1.5,
    warmupRings: 1,        // extra chunk rings warmed at session start
    regionSize: 2400,
    spawnRoadClasses: ["arterial", "collector", "local", "highway", "interstate"],
  };

  // Create a session from a seed.
  // opts: { config, worldFactory (DA.worldChunks.create),
  //         streamingFactory (DA.streaming.create), rng }
  // Returns a session object with world, streaming, spawn position,
  // and warmed chunk list.
  function createSession(seed, opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.config) || {});
    const worldFactory = (opts && opts.worldFactory) || null;
    const streamingFactory = (opts && opts.streamingFactory) || null;
    if (!worldFactory || !streamingFactory) {
      throw new Error("createSession requires worldFactory and streamingFactory");
    }
    const normalizedSeed = (seed >>> 0) || 1;

    // 1. Seed entry and world generation start.
    const world = worldFactory(normalizedSeed, {
      chunkSize: p.chunkSize,
      terrainResolution: 33,
      regionSize: p.regionSize,
    });

    // 2. Session spawn at a valid road position: pick a spawn node on
    // a drivable road class, deterministically from the seed.
    const spawn = pickSpawn(world, normalizedSeed, p);
    if (!spawn) throw new Error("no valid spawn position for seed " + normalizedSeed);

    // 3. Chunk streaming warm-up around the spawn.
    const streaming = streamingFactory(p.chunkSize, p.radiusChunks, p.unloadMargin);
    const warmed = warmChunks(streaming, world, spawn.position, p.warmupRings);

    return {
      seed: normalizedSeed,
      world,
      streaming,
      spawn,
      warmed,
      state: "ready",       // ready | started
    };
  }

  // Pick a spawn node on a drivable road class. Deterministic per
  // seed: hashes the seed to walk the class list and node list.
  function pickSpawn(world, seed, params) {
    const graph = world.graph;
    if (!graph || !graph.nodes || !graph.nodes.length) return null;
    const classes = (params && params.spawnRoadClasses) || DEFAULTS.spawnRoadClasses;
    // Collect nodes by class.
    const byClass = new Map();
    for (const node of graph.nodes) {
      const nodeClasses = (node.classes && node.classes.length) ? node.classes : ["local"];
      for (const cls of nodeClasses) {
        if (!classes.includes(cls)) continue;
        if (!byClass.has(cls)) byClass.set(cls, []);
        byClass.get(cls).push(node);
      }
    }
    // Deterministic hash walk: pick a class, then a node in it.
    let h = (seed >>> 0) || 1;
    const classKeys = [...byClass.keys()].sort();
    if (!classKeys.length) return null;
    h = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
    const classIndex = h % classKeys.length;
    const cls = classKeys[classIndex];
    const nodes = byClass.get(cls);
    h = Math.imul(h ^ classIndex, 0xc2b2ae35) >>> 0;
    const node = nodes[h % nodes.length];
    return {
      nodeId: node.id,
      position: [node.x, 0, node.y],
      heading: 0,
      roadClass: cls,
    };
  }

  // Warm chunks around a position: the streaming neighborhood plus
  // `rings` extra rings, building each chunk payload so the session
  // starts with the starting neighborhood generated.
  function warmChunks(streaming, world, position, rings) {
    const size = streaming.chunkSize;
    const radius = streaming.radius;
    const warm = rings || 0;
    const totalRadius = radius + warm;
    const cx = Math.floor(position[0] / size);
    const cy = Math.floor(position[2] / size);
    const warmed = [];
    const seen = new Set();
    for (let i = -totalRadius; i <= totalRadius; i++) {
      for (let j = -totalRadius; j <= totalRadius; j++) {
        const key = streaming.key(cx + i, cy + j);
        if (seen.has(key)) continue;
        seen.add(key);
        // Build the chunk payload (generation) and register it active.
        const payload = world.chunk(cx + i, cy + j);
        streaming.update(position[0], position[2], 0, 0, streaming.active);
        warmed.push({ x: cx + i, y: cy + j, payload });
      }
    }
    return warmed;
  }

  // Start the driving session: mark the session started and return the
  // initial session state (position, heading, active chunks).
  function start(session) {
    if (!session) return null;
    session.state = "started";
    return {
      seed: session.seed,
      position: session.spawn.position,
      heading: session.spawn.heading,
      roadClass: session.spawn.roadClass,
      activeChunks: session.streaming.active.size,
    };
  }

  // Entry is repeatable for the same seed: two sessions from one seed
  // must produce the same spawn and warmed chunk keys.
  function sameEntry(sessionA, sessionB) {
    if (!sessionA || !sessionB) return false;
    if (sessionA.seed !== sessionB.seed) return false;
    if (sessionA.spawn.nodeId !== sessionB.spawn.nodeId) return false;
    if (sessionA.spawn.position[0] !== sessionB.spawn.position[0] ||
        sessionA.spawn.position[2] !== sessionB.spawn.position[2]) return false;
    const a = sessionA.warmed.map((w) => w.x + "," + w.y).sort();
    const b = sessionB.warmed.map((w) => w.x + "," + w.y).sort();
    return JSON.stringify(a) === JSON.stringify(b);
  }

  return {
    DEFAULTS,
    createSession,
    pickSpawn,
    warmChunks,
    start,
    sameEntry,
  };
})();
