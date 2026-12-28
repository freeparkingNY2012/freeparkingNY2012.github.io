import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, pointAtLoop } from '../src/js/world.js';

test('road graph is fully connected (BFS reaches every node)', () => {
  const w = createWorld('connect-seed');
  assert.ok(w.nodes.length > 40, `expected a real graph, got ${w.nodes.length} nodes`);
  assert.ok(w.edges.length >= w.nodes.length - 1);
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const n = stack.pop();
    for (const m of w.adjacency[n]) {
      if (!seen.has(m)) { seen.add(m); stack.push(m); }
    }
  }
  assert.equal(seen.size, w.nodes.length, 'graph must be one connected component');
});

test('world generation is deterministic for a given seed', () => {
  const a = createWorld('det-seed');
  const b = createWorld('det-seed');
  const pts = [[0, 0], [137.5, -402.2], [-900, 300], [500, 500], [-200, 800]];
  for (const [x, z] of pts) {
    assert.equal(a.heightAt(x, z), b.heightAt(x, z));
    assert.equal(a.surfaceAt(x, z).type, b.surfaceAt(x, z).type);
    assert.equal(a.surfaceAt(x, z).y, b.surfaceAt(x, z).y);
  }
  assert.equal(a.roads.length, b.roads.length);
  assert.equal(a.nodes.length, b.nodes.length);
});

test('different seeds produce different terrain', () => {
  const a = createWorld('seed-a');
  const b = createWorld('seed-b');
  let differs = false;
  for (let x = -800; x <= 800; x += 173) {
    if (a.heightAt(x, x * 0.7) !== b.heightAt(x, x * 0.7)) differs = true;
  }
  assert.ok(differs);
});

test('surfaceAt reports roads where roads are and terrain elsewhere', () => {
  const w = createWorld('surf-seed');
  const center = w.surfaceAt(0, 0); // town intersection
  assert.equal(center.onRoad, true);
  assert.ok(['town', 'arterial'].includes(center.type));
  const spawn = w.spawnPoint();
  assert.equal(w.surfaceAt(spawn.x, spawn.z).onRoad, true);
  // ring highway point from an actual sample
  const ringSample = w.roads[0].samples[10];
  const ringSurf = w.surfaceAt(ringSample.x, ringSample.z);
  assert.equal(ringSurf.type, 'highway');
  assert.ok(Number.isFinite(ringSurf.y));
  // a point far from any road (inside a block, near map edge) should be terrain for at least some probes
  let terrainFound = false;
  for (const [x, z] of [[330, 330], [-330, -330], [330, -330], [-430, 430], [730, 730]]) {
    if (!w.surfaceAt(x, z).onRoad) terrainFound = true;
  }
  assert.ok(terrainFound, 'expected off-road terrain probes to exist');
});

test('heightfield is finite everywhere probed', () => {
  const w = createWorld('finite-seed');
  for (let x = -1250; x <= 1250; x += 125) {
    for (let z = -1250; z <= 1250; z += 125) {
      assert.ok(Number.isFinite(w.heightAt(x, z)));
      const n = w.normalAt(x, z);
      assert.ok(Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-6);
    }
  }
});

test('route loops are closed, positive-length, and continuous', () => {
  const w = createWorld('loop-seed');
  for (const name of ['highway', 'town', 'arterialMid', 'arterialOuter']) {
    const loop = w.loops[name];
    assert.ok(loop.total > 100, `${name} loop too short`);
    const p0 = pointAtLoop(loop, 0);
    const p1 = pointAtLoop(loop, 5);
    const pEnd = pointAtLoop(loop, loop.total - 5);
    assert.ok(Math.hypot(p1.x - p0.x, p1.z - p0.z) < 8, `${name} loop discontinuous at start`);
    assert.ok(Math.hypot(pEnd.x - p0.x, pEnd.z - p0.z) < 10, `${name} loop does not close`);
  }
});

test('ring/arterial connectors are deterministic curved road and graph chains', () => {
  const w = createWorld('connector-seed');
  const same = createWorld('connector-seed');
  assert.equal(w.connectors.length, 20);
  assert.deepEqual(w.connectors.map((c) => c.points), same.connectors.map((c) => c.points));
  assert.notDeepEqual(w.connectors.map((c) => c.bend), createWorld('different-connector-seed').connectors.map((c) => c.bend));
  for (const c of w.connectors) {
    const a = w.nodes[c.arterialNode], b = w.nodes[c.ringNode];
    assert.deepEqual(c.points[0], { x: a.x, z: a.z });
    assert.deepEqual(c.points.at(-1), { x: b.x, z: b.z });
    assert.ok(c.points.length > 2 && c.road.total > 0);
    assert.ok(c.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z)));
    assert.ok(c.nodeIds.length > 2, 'connector must contain intermediate graph nodes');
    for (let i = 0; i + 1 < c.nodeIds.length; i++) {
      const [aId, bId] = [c.nodeIds[i], c.nodeIds[i + 1]];
      assert.ok(w.edges.some(([x, y]) => (x === aId && y === bId) || (x === bId && y === aId)),
        `${c.id} graph chain is missing edge ${aId}-${bId}`);
    }
  }
});

test('connector centerlines are on-road in the shared surface index', () => {
  const w = createWorld('connector-surface-seed');
  let probes = 0;
  for (const c of w.connectors) {
    for (const p of c.road.samples) {
      const surface = w.surfaceAt(p.x, p.z);
      assert.equal(surface.onRoad, true, `${c.id} centerline left road at ${p.x},${p.z}`);
      assert.ok(Number.isFinite(surface.y));
      probes++;
    }
  }
  assert.ok(probes > 100, `expected dense connector surface probes, got ${probes}`);
});

test('prop placement is deterministic and road-aware', () => {
  const w = createWorld('props-seed');
  const p1 = w.propPlacement();
  const p2 = w.propPlacement();
  assert.equal(p1.trees.length, p2.trees.length);
  assert.equal(p1.buildings.length, p2.buildings.length);
  assert.deepEqual(p1.trees[0], p2.trees[0]);
  assert.ok(p1.trees.length > 500);
  assert.ok(p1.buildings.length > 20);
  assert.ok(p1.lights.length > 50);
  assert.ok(p1.barriers.length > 100);
  for (const t of p1.trees.slice(0, 60)) {
    assert.ok(w.roadDistanceAt(t.x, t.z) > 5, 'tree too close to road');
  }
});
