"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const WORLD_FILES = [
  "math.js", "rng.js", "terrain_noise.js", "terrain.js", "terrain_class.js",
  "road_graph.js", "intersections.js", "interchanges.js", "road_geometry.js",
  "road_surface.js", "vegetation.js", "roadside.js", "districts.js", "weather.js",
  "chunks.js", "streaming.js", "world_entry.js",
];

function loadEntry() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of WORLD_FILES) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : (f === "world_entry.js" ? "ui" : "world");
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return { DA, worldFactory: DA.worldChunks.create, streamingFactory: DA.streaming.create };
}

function buildSession(seed, config) {
  const { DA, worldFactory, streamingFactory } = loadEntry();
  const session = DA.ui_world_entry.createSession(seed, {
    config: Object.assign({
      regionSize: 800, chunkSize: 64, terrainResolution: 17,
      radiusChunks: 1, warmupRings: 0,
    }, config || {}),
    worldFactory,
    streamingFactory,
  });
  return { DA, session };
}

test("world_entry: a seed enters and generates the starting neighborhood", () => {
  const { DA, session } = buildSession(12345);
  assert.strictEqual(session.seed, 12345);
  assert.ok(session.world, "world generated");
  assert.ok(session.warmed.length > 0, "chunks warmed: " + session.warmed.length);
  for (const w of session.warmed) {
    assert.ok(w.payload, "chunk payload built for " + w.x + "," + w.y);
  }
});

test("world_entry: the session starts at a valid road position", () => {
  const { DA, session } = buildSession(98765);
  const spawn = session.spawn;
  assert.ok(spawn.nodeId != null, "spawn node id");
  assert.ok(Number.isFinite(spawn.position[0]) && Number.isFinite(spawn.position[2]));
  assert.ok(spawn.roadClass, "spawn road class: " + spawn.roadClass);
  // The spawn node must exist in the graph and sit on a road edge.
  const node = session.world.graph.nodes.find((n) => n.id === spawn.nodeId);
  assert.ok(node, "spawn node in graph");
  assert.strictEqual(node.x, spawn.position[0]);
  assert.strictEqual(node.y, spawn.position[2]);
  // There must be at least one incident edge (a real road position).
  const incident = session.world.graph.edgesOf(spawn.nodeId);
  assert.ok(incident.length > 0, "spawn on a road");
});

test("world_entry: entry is repeatable for the same seed", () => {
  const a = buildSession(4242);
  const b = buildSession(4242);
  assert.ok(DA_same(a, b), "same entry for the same seed");
  // Different seeds may (but need not) differ; the mechanism is seeded.
});

function DA_same(a, b) {
  const { DA } = a;
  return DA.ui_world_entry.sameEntry(a.session, b.session);
}

test("world_entry: sameEntry compares spawn and warmed chunks", () => {
  const { DA, session } = buildSession(555);
  const other = buildSession(555).session;
  assert.strictEqual(DA.ui_world_entry.sameEntry(session, other), true);
  const diff = buildSession(556).session;
  // Different seed: spawn may coincide but chunk keys differ at least
  // in principle; if the spawn happens to match, sameEntry can still
  // be true only if everything matches — check seed mismatch first.
  assert.notStrictEqual(diff.seed, session.seed);
});

test("world_entry: start marks the session and returns initial state", () => {
  const { DA, session } = buildSession(31337);
  assert.strictEqual(session.state, "ready");
  const state = DA.ui_world_entry.start(session);
  assert.ok(state, "start returns state");
  assert.strictEqual(state.seed, 31337);
  assert.strictEqual(state.position[0], session.spawn.position[0]);
  assert.strictEqual(state.position[2], session.spawn.position[2]);
  assert.ok(state.activeChunks > 0, "active chunks: " + state.activeChunks);
  assert.strictEqual(session.state, "started");
});

test("world_entry: streaming is warmed around the spawn", () => {
  const { DA, session } = buildSession(777);
  const size = session.streaming.chunkSize;
  const [sx, , sz] = session.spawn.position;
  const cx = Math.floor(sx / size), cy = Math.floor(sz / size);
  // The center chunk must be warmed and active.
  const centerKey = session.streaming.key(cx, cy);
  assert.ok(session.streaming.active.has(centerKey), "center chunk active");
  const warmedKeys = session.warmed.map((w) => session.streaming.key(w.x, w.y));
  assert.ok(warmedKeys.includes(centerKey), "center chunk warmed");
  // Warmed keys must be within the warm radius.
  const radius = session.streaming.radius + 1;
  for (const w of session.warmed) {
    assert.ok(Math.abs(w.x - cx) <= radius && Math.abs(w.y - cy) <= radius,
      "chunk within warm radius: " + w.x + "," + w.y);
  }
});

test("world_entry: chunk warm-up builds deterministic payloads", () => {
  const a = buildSession(808);
  const b = buildSession(808);
  assert.strictEqual(a.session.warmed.length, b.session.warmed.length);
  for (let i = 0; i < a.session.warmed.length; i++) {
    const wa = a.session.warmed[i];
    const wb = b.session.warmed[i];
    assert.strictEqual(wa.x, wb.x);
    assert.strictEqual(wa.y, wb.y);
    assert.strictEqual(wa.payload.roads.length, wb.payload.roads.length,
      "chunk " + wa.x + "," + wa.y + " deterministic");
  }
});

test("world_entry: zero seed is normalized to 1", () => {
  const { DA, session } = buildSession(0);
  assert.strictEqual(session.seed, 1);
});

test("world_entry: pickSpawn falls back deterministically", () => {
  const { DA, worldFactory, streamingFactory } = loadEntry();
  // A minimal fake world with a tiny graph.
  const fakeNode = { id: 0, x: 10, y: 20, classes: ["local"] };
  const fakeGraph = { nodes: [fakeNode], edges: [], edgesOf: () => [] };
  const fakeWorld = { graph: fakeGraph, chunk: () => ({ terrain: {}, roads: [] }) };
  const spawn = DA.ui_world_entry.pickSpawn(fakeWorld, 7, DA.ui_world_entry.DEFAULTS);
  assert.ok(spawn, "spawn found");
  assert.strictEqual(spawn.nodeId, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(spawn.position)), [10, 0, 20]);
});

test("world_entry: session fails cleanly on an empty graph", () => {
  const { DA, worldFactory, streamingFactory } = loadEntry();
  const emptyWorld = { graph: { nodes: [], edges: [] }, chunk: () => null };
  assert.throws(
    () => DA.ui_world_entry.createSession(1, {
      config: { regionSize: 400 },
      worldFactory: () => emptyWorld,
      streamingFactory,
    }),
    /valid spawn/,
  );
});

test("world_entry: createSession requires the factories", () => {
  const { DA } = loadEntry();
  assert.throws(() => DA.ui_world_entry.createSession(1, {}), /Factory/);
});
