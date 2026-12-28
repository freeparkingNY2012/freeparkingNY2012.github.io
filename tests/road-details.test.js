import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  roadSignPlacements, roadSignLod, roadSignVisibleEntries, roadDetailLoadedEntries, ROAD_SIGN_RANGES,
  roadBarrierPlacements, roadBarrierLod, roadBarrierVisibleEntries, ROAD_BARRIER_RANGES,
  roadMarkingSegments, roadMarkingIntervals, roadMarkingLod, rampMarkingSegments, ROAD_MARKING_RANGES,
  polylineMarkingSegments, markingRibbonVertices, makeRibbonSampler, roadSampleDistances,
} from '../src/roadDetails.js';
import { CHUNK_SIZE, ROAD_SPACING } from '../src/rng.js';
import { distToRamps, rampArcs, RAMP_HALF_WIDTH } from '../src/interchanges.js';
import { LANE_OFFSET } from '../src/traffic.js';

const options = { ox: 0, oz: 0, chunkSize: CHUNK_SIZE, roadSpacing: ROAD_SPACING, seed: 42 };

test('road sign placements are deterministic and keep each sign in chunk ownership', () => {
  const a = roadSignPlacements(options);
  const b = roadSignPlacements(options);
  assert.deepEqual(a, b);
  assert.ok(a.length >= 8, 'each owned road edge contributes signs');
  for (const sign of a) {
    assert.ok(sign.x >= 2 && sign.x < CHUNK_SIZE - 2);
    assert.ok(sign.z >= 2 && sign.z < CHUNK_SIZE - 2);
    assert.ok(['x', 'z'].includes(sign.axis));
    assert.match(sign.roadChunkKey, /^-?\d+,-?\d+$/);
    assert.ok(Math.abs(sign.faceX) + Math.abs(sign.faceZ) === 1);
    assert.ok(Math.abs(Math.hypot(sign.faceX, sign.faceZ) - 1) < 1e-9);
    assert.ok(['speed', 'warning'].includes(sign.kind));
    assert.ok(Number.isFinite(sign.yaw) && sign.width > 0 && sign.height > 0 && sign.poleHeight > 0);
    assert.equal(sign.yaw, Math.atan2(sign.faceX, sign.faceZ));
    assert.ok(distToRamps(sign.x, sign.z) >= RAMP_HALF_WIDTH + 2, 'sign is outside ramp corridor');
    if (sign.axis === 'z') assert.equal(sign.faceZ, 0, 'vertical-road sign faces across x');
    else assert.equal(sign.faceX, 0, 'horizontal-road sign faces across z');
  }
});

test('boundary roads receive signs on both sides without duplicate positions', () => {
  const right = roadSignPlacements({ ...options, ox: 0, oz: 0 });
  const left = roadSignPlacements({ ...options, ox: -CHUNK_SIZE, oz: 0 });
  const atBoundary = [...right, ...left].filter(sign =>
    sign.axis === 'z' && Math.abs(Math.abs(sign.x) - 12.9) < 1e-6);
  assert.ok(atBoundary.some(sign => sign.x > 0), 'right side of x=0 road');
  assert.ok(atBoundary.some(sign => sign.x < 0), 'left side of x=0 road');
  const positions = atBoundary.map(sign => `${sign.x},${sign.z}`);
  assert.equal(new Set(positions).size, positions.length, 'no duplicate signs across chunk seam');
});

test('sign RNG is isolated from existing world randomness and seed changes placements', () => {
  const baseline = roadSignPlacements(options);
  const otherSeed = roadSignPlacements({ ...options, seed: 43 });
  assert.notDeepEqual(baseline.map(s => [s.x, s.z, s.kind]), otherSeed.map(s => [s.x, s.z, s.kind]));
  assert.deepEqual(roadSignPlacements(options), baseline, 'repeated generation does not consume shared state');
});

test('distance LOD hides signs beyond the selected quality range and retains near detail', () => {
  const sign = { x: 0, z: 0 };
  const near = roadSignLod(sign, { x: 10, z: 0 }, 'high');
  assert.equal(near.visible, true);
  assert.equal(near.detail, 1);
  const far = roadSignLod(sign, { x: ROAD_SIGN_RANGES.high + 1, z: 0 }, 'high');
  assert.equal(far.visible, false);
  const low = roadSignLod(sign, { x: ROAD_SIGN_RANGES.low + 1, z: 0 }, 'low');
  assert.equal(low.visible, false);
  const fallback = roadSignLod(sign, { x: 0, z: 0 }, 'not-a-tier');
  assert.equal(fallback.visible, true, 'unknown tiers use the safe medium range');
  assert.equal(fallback.range, ROAD_SIGN_RANGES.medium);
});

test('invalid observations fail closed and visible selection preserves order', () => {
  const invalid = roadSignLod(null, null, 'not-a-tier');
  assert.equal(invalid.visible, false);
  assert.equal(invalid.distance, Infinity);
  const entries = [
    { sign: { x: 0, z: 0 }, id: 'near' },
    { sign: { x: 1000, z: 0 }, id: 'far' },
    { sign: { x: 10, z: 0 }, id: 'middle' },
  ];
  assert.deepEqual(roadSignVisibleEntries(entries, { x: 0, z: 0 }, 'low').map(e => e.id), ['near', 'middle']);
  assert.deepEqual(roadSignVisibleEntries(null, { x: 0, z: 0 }), []);
});

test('loaded-road-chunk filtering follows chunk lifetime and fails closed', () => {
  const entries = [
    { sign: { roadChunkKey: '0,0' }, id: 'loaded' },
    { sign: { roadChunkKey: '1,0' }, id: 'disposed' },
    { sign: { roadChunkKey: 42 }, id: 'invalid' },
  ];
  assert.deepEqual(roadDetailLoadedEntries(entries, new Set(['0,0'])).map(entry => entry.id), ['loaded']);
  assert.deepEqual(roadDetailLoadedEntries(entries, new Map([['0,0', {}]])).map(entry => entry.id), ['loaded']);
  assert.deepEqual(roadDetailLoadedEntries(entries, new Set()), []);
  assert.deepEqual(roadDetailLoadedEntries(null, new Set(['0,0'])), []);
  assert.deepEqual(roadDetailLoadedEntries(entries, null), []);
});

test('invalid placement inputs fail closed without throwing', () => {
  assert.deepEqual(roadSignPlacements({ chunkSize: 0 }), []);
  assert.deepEqual(roadSignPlacements({ roadSpacing: -1 }), []);
  assert.deepEqual(roadSignPlacements({ seed: NaN }), []);
});

test('shipped chunk renderer uses sign posts, axis-aware height, LOD selection, and disposal', () => {
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(source, /signPole: new THREE\.CylinderGeometry\(0\.09, 0\.12, 1, 6\)/);
  assert.match(source, /addInst\(GEO\.signPole, MAT\.pole, signPoles\)/);
  assert.match(source, /bridgedGroundHeight\(sign\.x, sign\.z, sign\.axis\)/);
  assert.match(source, /roadDetailLoadedEntries\(details\.entries, chunks\)/);
  assert.match(source, /roadSignVisibleEntries\(/);
  assert.match(source, /c\.group\.traverse\(\(o\) => \{ if \(o\.isInstancedMesh\) o\.dispose\(\); \}\)/);
  assert.match(source, /updateRoadSignLod\(\)/);
  assert.match(source, /roadMarkingSegments\(/);
  assert.match(source, /rampMarkingSegments\(/);
  assert.match(source, /makeRibbonSampler\(/);
  assert.match(source, /roadBarrierPlacements\(/);
  assert.match(source, /roadBarrierVisibleEntries\(/);
  assert.match(source, /markingMesh/);
  assert.doesNotMatch(source, /ctx\.fillRect\(4, 0, 5, s\)/, 'texture-only road lines are not the implementation');
});


test('straight markings use shipped lane centres and road half-widths', () => {
  for (const vertical of [true, false]) {
    const line = 180, from = 20, to = 160;
    const segments = roadMarkingSegments({ vertical, line, from, to, halfWidth: 5.6 });
    const edges = segments.filter(segment => segment.kind === 'edge');
    const centres = segments.filter(segment => segment.kind === 'center');
    assert.equal(edges.length, 2);
    assert.deepEqual(edges.map(segment => segment.offset).sort((a, b) => a - b), [-5.25, 5.25]);
    assert.ok(centres.length > 0);
    assert.ok(centres.every(segment => segment.offset === 0));
    assert.deepEqual(segments[0].laneCenters, [-LANE_OFFSET, LANE_OFFSET]);
    for (const segment of segments) {
      for (const [x, z] of segment.points) {
        if (vertical) assert.equal(x, line);
        else assert.equal(z, line);
      }
    }
  }
});

test('dash phase remains continuous across a chunk boundary and negative coordinates', () => {
  const options = { kind: 'center', dashPeriod: 3.5, dashLength: 2.1 };
  const left = polylineMarkingSegments([[0, -8], [0, 2]], { ...options, distanceOffset: -8 });
  const right = polylineMarkingSegments([[0, 2], [0, 12]], { ...options, distanceOffset: 2 });
  const worldIntervals = segments => segments.map(segment => [
    segment.points[0][1], segment.points[segment.points.length - 1][1],
  ]).sort((a, b) => a[0] - b[0]);
  const leftWorld = worldIntervals(left), rightWorld = worldIntervals(right);
  assert.ok(leftWorld.some(([, end]) => Math.abs(end - 2) < 1e-7), 'left chunk clips the dash at the seam');
  assert.ok(rightWorld.some(([start]) => Math.abs(start - 2) < 1e-7), 'right chunk resumes the same dash');
  assert.ok(rightWorld.some(([start, end]) => Math.abs(start - 3.5) < 1e-7 && Math.abs(end - 5.6) < 1e-7));
  const all = [...leftWorld, ...rightWorld].sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < all.length; i++) assert.ok(all[i][0] >= all[i - 1][1] - 1e-7, 'no overlapping dashes');
});

test('intersection intervals leave clear crossing boxes and preserve valid endpoints', () => {
  const intervals = roadMarkingIntervals(0, 360);
  assert.ok(intervals.length >= 2);
  for (const [from, to] of intervals) {
    assert.ok(from < to);
    for (const crossing of [0, 180, 360]) {
      const half = (crossing % 720 === 0 ? 10.5 : 5.6) + 1;
      assert.ok(to <= crossing - half + 1e-7 || from >= crossing + half - 1e-7);
    }
  }
  assert.deepEqual(roadMarkingIntervals(10, 10), []);
  assert.deepEqual(roadMarkingIntervals(0, Infinity), []);
});

test('ribbon vertices have upward winding on straight roads and curved ramps', () => {
  const segments = [
    ...roadMarkingSegments({ vertical: true, line: 180, from: 20, to: 160 }),
    ...roadMarkingSegments({ vertical: false, line: 180, from: 20, to: 160 }),
    ...rampMarkingSegments(rampArcs(720, 720)[0]),
  ];
  assert.ok(segments.length > 0);
  for (const segment of segments) {
    const vertices = markingRibbonVertices(segment);
    assert.ok(vertices.length >= 2);
    for (let i = 0; i < vertices.length - 1; i++) {
      const a = vertices[i][0], b = vertices[i][1], c = vertices[i + 1][0];
      // Cross product Y for vectors a->b and a->c in the x/z plane.
      const normalY = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
      assert.ok(normalY > 0, `upward triangle for ${segment.kind}/${segment.axis}`);
    }
  }
});

test('shared ribbon sampler reproduces road corner heights and rejects invalid data', () => {
  const points = [[0, 0], [0, 15], [0, 30]];
  const height = (x, z) => 2 * x + 0.1 * z + 3;
  const sampler = makeRibbonSampler(points, 5.6, height);
  assert.ok(sampler);
  for (const row of sampler.rows) for (const vertex of [row.a, row.b]) {
    assert.ok(Math.abs(sampler.heightAt(vertex.x, vertex.z) - height(vertex.x, vertex.z)) < 1e-7);
  }
  assert.equal(makeRibbonSampler([[0, 0]], 5.6, height), null);
  assert.equal(makeRibbonSampler(points, 0, height), null);
  assert.equal(makeRibbonSampler(points, 5.6, null), null);
  assert.deepEqual(roadSampleDistances(0, 32), [0, 15, 30, 32]);
});

test('highway barriers are deterministic roadside instances with chunk ownership', () => {
  const a = roadBarrierPlacements(options);
  assert.deepEqual(a, roadBarrierPlacements(options));
  assert.ok(a.length >= 8);
  for (const barrier of a) {
    const line = barrier.axis === 'z' ? Math.round(barrier.x / 720) * 720 : Math.round(barrier.z / 720) * 720;
    const lateral = barrier.axis === 'z' ? barrier.x - line : barrier.z - line;
    assert.ok(Math.abs(Math.abs(lateral) - 11.5) < 1e-7, 'barrier is outside the highway edge');
    assert.ok(barrier.width > 0 && barrier.height > 0 && barrier.length > barrier.width);
    assert.ok(barrier.x >= 0 && barrier.x < CHUNK_SIZE && barrier.z >= 0 && barrier.z < CHUNK_SIZE);
    assert.equal(barrier.ownerChunkKey, '0,0');
    assert.match(barrier.roadChunkKey, /^-?\d+,-?\d+$/);
    assert.ok(distToRamps(barrier.x, barrier.z) >= RAMP_HALF_WIDTH + 1.5);
  }
  const nearby = [];
  for (let cx = -1; cx <= 1; cx++) for (let cz = -1; cz <= 1; cz++) {
    nearby.push(...roadBarrierPlacements({ ...options, ox: cx * CHUNK_SIZE, oz: cz * CHUNK_SIZE }));
  }
  assert.equal(new Set(nearby.map(item => item.id)).size, nearby.length);
  assert.equal(new Set(nearby.map(item => `${item.x},${item.z}`)).size, nearby.length);
});

test('barrier and marking LOD fail closed and preserve visible order', () => {
  const barrier = { x: 0, z: 0 };
  assert.equal(roadBarrierLod(barrier, { x: ROAD_BARRIER_RANGES.high + 1, z: 0 }, 'high').visible, false);
  assert.equal(roadBarrierLod(barrier, { x: 0, z: 0 }, 'unknown').range, ROAD_BARRIER_RANGES.medium);
  assert.equal(roadBarrierLod(null, null).visible, false);
  const entries = [{ barrier: { x: 0, z: 0 }, id: 'near' }, { barrier: { x: 1000, z: 0 }, id: 'far' }];
  assert.deepEqual(roadBarrierVisibleEntries(entries, { x: 0, z: 0 }, 'low').map(entry => entry.id), ['near']);
  assert.equal(roadMarkingLod(0, 0, { x: ROAD_MARKING_RANGES.low + 1, z: 0 }, 'low').visible, false);
  assert.equal(roadMarkingLod(NaN, 0, { x: 0, z: 0 }).visible, false);
});

test('invalid marking inputs fail closed without throwing', () => {
  assert.deepEqual(roadMarkingSegments({ vertical: 'yes', line: 0, from: 0, to: 10 }), []);
  assert.deepEqual(roadMarkingSegments({ vertical: true, line: 0, from: 10, to: 0 }), []);
  assert.deepEqual(roadMarkingSegments({ vertical: true, line: 0, from: 0, to: 10, halfWidth: NaN }), []);
  assert.deepEqual(polylineMarkingSegments([[0, 0]], { kind: 'center' }), []);
  assert.deepEqual(polylineMarkingSegments([[0, 0], [0, 10]], { kind: 'center', dashPeriod: -1 }), []);
  assert.deepEqual(rampMarkingSegments(null), []);
});
