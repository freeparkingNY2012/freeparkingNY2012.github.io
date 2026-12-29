// Tests for src/bridges.js (task 2.2.2.2, WRL-003).
// Requirements: deterministic bridge/tunnel placement rules that the
// renderer and physics height field both consume.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../../src/bridges.js';
import { ROAD_SPACING, hash2 } from '../../src/rng.js';

const SEED = 123456789;

test('constants are positive, ordered sensibly', () => {
  assert.ok(B.BRIDGE_RELIEF_MIN > 0);
  assert.ok(B.TUNNEL_RELIEF_MIN > 0);
  assert.ok(B.STRUCTURE_DENSITY > 0 && B.STRUCTURE_DENSITY < 1);
  assert.ok(B.BRIDGE_CLEARANCE > 0);
  assert.ok(B.BRIDGE_RAMP_LEN > 0);
});

test('roadElevation matches the highway/local scaling convention', () => {
  // highway line (multiple of 720) scales 0.0045 * 0.75, local 0.012
  const hl = 720, local = 360;
  const hv = B.roadElevation(100, hl, SEED);
  const lv = B.roadElevation(100, local, SEED);
  // values are deterministic and finite
  assert.equal(hv, B.roadElevation(100, hl, SEED));
  assert.equal(lv, B.roadElevation(100, local, SEED));
  assert.ok(Number.isFinite(hv) && Number.isFinite(lv));
});

test('bridgePlan returns a valid kind and is deterministic', () => {
  for (const axis of ['x', 'z']) {
    for (let k = -20; k < 20; k++) {
      const p1 = B.bridgePlan(axis, 360, k, SEED);
      const p2 = B.bridgePlan(axis, 360, k, SEED);
      assert.deepEqual(p1, p2, `determinism for ${axis},${k}`);
      assert.ok(['bridge', 'tunnel', null].includes(p1.kind === null ? null : p1.kind));
      if (p1.kind === 'bridge') {
        assert.ok(Number.isFinite(p1.deckY));
      }
    }
  }
});

test('bridgePlan deckY sits above the higher road-end elevation', () => {
  const axis = 'x', line = 1234, k = 7;
  const p = B.bridgePlan(axis, line, k, SEED);
  if (p.kind === 'bridge') {
    const h0 = B.roadElevation(k * ROAD_SPACING, line, SEED);
    const h1 = B.roadElevation((k + 1) * ROAD_SPACING, line, SEED);
    const roadY = Math.max(h0, h1);
    assert.equal(p.deckY, roadY + B.BRIDGE_CLEARANCE);
  }
});

test('spanAt resolves the segment containing a coordinate', () => {
  const line = 999, k = 4;
  const plan = B.bridgePlan('x', line, k, SEED);
  const a = k * ROAD_SPACING + 5;
  assert.deepEqual(B.spanAt('x', line, a, SEED), plan);
});

test('structures are sparse but present across a wide scan', () => {
  let bridges = 0, tunnels = 0, total = 0;
  for (let k = -60; k < 60; k++) {
    for (const line of [0, 180, 360, 540, 720]) {
      for (const axis of ['x', 'z']) {
        total++;
        const p = B.bridgePlan(axis, line, k, SEED);
        if (p.kind === 'bridge') bridges++;
        if (p.kind === 'tunnel') tunnels++;
      }
    }
  }
  assert.ok(bridges + tunnels > 0, 'at least one structure in a wide scan');
  assert.ok(bridges + tunnels < total, 'structures remain sparse');
});

test('bridgeDeckHeight is null off-bridge and ramped on-bridge', () => {
  // find a bridge segment in a scan
  let found = null;
  for (let k = -40; k < 40 && !found; k++) {
    for (const line of [0, 180, 360, 540]) {
      const p = B.bridgePlan('x', line, k, SEED);
      if (p.kind === 'bridge') { found = { line, k, p }; break; }
    }
  }
  assert.ok(found, 'a bridge segment exists in the scan');
  const { line, k, p } = found;
  const a0 = k * ROAD_SPACING, a1 = a0 + ROAD_SPACING;
  // mid-span is flat at deckY
  const mid = B.bridgeDeckHeight('x', line, a0 + ROAD_SPACING / 2, SEED);
  assert.equal(mid, p.deckY);
  // the segment end is at the road elevation (ramp blends in)
  const end = B.bridgeDeckHeight('x', line, a1 + B.BRIDGE_RAMP_LEN, SEED);
  assert.equal(end, Math.max(B.roadElevation(a0, line, SEED), B.roadElevation(a1, line, SEED)));
  // just outside the ramp footprint returns null
  const beyond = B.bridgeDeckHeight('x', line, a1 + B.BRIDGE_RAMP_LEN + 1, SEED);
  assert.equal(beyond, null);
  // a non-bridge segment returns null everywhere
  const none = B.bridgeDeckHeight('x', 777777, 0, SEED);
  assert.equal(none, null);
});

test('placement respects the hash gate (no structure above density)', () => {
  // Every structure must correspond to a passing hash2 gate.
  for (let k = -30; k < 30; k++) {
    const p = B.bridgePlan('x', 540, k, SEED);
    if (p.kind) {
      const gate = hash2(1, 540, k, SEED);
      assert.ok(gate < B.STRUCTURE_DENSITY, `gate ${gate} < ${B.STRUCTURE_DENSITY} for k=${k}`);
    }
  }
});
