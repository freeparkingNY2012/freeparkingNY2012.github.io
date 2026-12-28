// DRIVE AMERICA — tests/intersections.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Intersections: segmentIntersect detects a crossing', () => {
    // horizontal segment (0,0)-(10,0) crosses vertical (5,-5)-(5,5) at (5,0)
    const ip = DA.intersections.segmentIntersect(0, 0, 10, 0, 5, -5, 5, 5);
    if (!ip) throw new Error('no intersection detected');
    if (Math.abs(ip.x - 5) > 1e-6 || Math.abs(ip.z - 0) > 1e-6) throw new Error('wrong point: ' + JSON.stringify(ip));
  }],
  ['Intersections: segmentIntersect returns null for non-crossing segments', () => {
    const ip = DA.intersections.segmentIntersect(0, 0, 1, 0, 5, 0, 6, 0);
    if (ip !== null) throw new Error('should not intersect disjoint segments');
  }],
  ['Intersections: segmentIntersect returns null for parallel segments', () => {
    const ip = DA.intersections.segmentIntersect(0, 0, 10, 0, 0, 5, 10, 5);
    if (ip !== null) throw new Error('parallel segments should not intersect');
  }],
  ['Intersections: grid roads produce intersections at crossings', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'ix', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const ix = ch.intersections;
    if (!(ix.length > 0)) throw new Error('no intersections generated for grid');
    // Each intersection should reference at least 2 roads.
    for (const m of ix) {
      if (m.roads.length < 2) throw new Error('intersection references < 2 roads');
    }
  }],
  ['Intersections: each intersection has valid turning geometry', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'ix2', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    for (const m of ch.intersections) {
      if (!(m.turningRadius > 0)) throw new Error('non-positive turning radius');
      if (!m.type) throw new Error('missing intersection type');
      if (typeof m.x !== 'number' || typeof m.z !== 'number') throw new Error('bad coordinates');
    }
  }],
  ['Intersections: highway intersections get larger turning radius', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'ix3', half: 2000, spacing: 500 });
    // The perimeter highway lies at the world boundary; scan edge chunks to find it.
    let highway = [], standard = [];
    for (const [cx, cz] of [[4, 0], [0, 4], [-4, 0], [0, -4], [0, 0]]) {
      const ch = cm.get(cx, cz);
      for (const m of ch.intersections) {
        if (m.type === 'highway') highway.push(m);
        else standard.push(m);
      }
    }
    if (highway.length === 0) throw new Error('no highway intersections found in edge chunks');
    if (standard.length > 0) {
      const hr = highway[0].turningRadius, sr = standard[0].turningRadius;
      if (!(hr > sr)) throw new Error('highway turning radius not larger than standard');
    }
  }],
  ['Intersections: deterministic for a chunk', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'ix4', half: 2000, spacing: 500 });
    const a = cm.get(0, 0).intersections;
    const b = cm.get(0, 0).intersections;
    if (a.length !== b.length) throw new Error('intersection count differs');
    for (let i = 0; i < a.length; i++) {
      if (a[i].x !== b[i].x || a[i].z !== b[i].z || a[i].type !== b[i].type)
        throw new Error('intersection differs at ' + i);
    }
  }],
  ['Intersections: seam-consistent — boundary crossings present in both chunks', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'ix5', half: 2000, spacing: 500 });
    const a = cm.get(0, 0).intersections;
    const b = cm.get(1, 0).intersections;
    // The vertical road at x=500 crosses horizontal roads; those crossings near
    // x=500 should appear in both adjacent chunks (roads overlap via margin).
    const nearA = a.filter((m) => Math.abs(m.x - 500) < 1);
    const nearB = b.filter((m) => Math.abs(m.x - 500) < 1);
    if (nearA.length === 0 || nearB.length === 0) throw new Error('no boundary intersections in one chunk');
    // At least one matching crossing coordinate should exist in both.
    const aKeys = nearA.map((m) => m.x.toFixed(1) + ',' + m.z.toFixed(1));
    const bKeys = nearB.map((m) => m.x.toFixed(1) + ',' + m.z.toFixed(1));
    const common = aKeys.filter((k) => bKeys.indexOf(k) >= 0);
    if (common.length === 0) throw new Error('no common boundary intersection between chunks');
  }],
];
