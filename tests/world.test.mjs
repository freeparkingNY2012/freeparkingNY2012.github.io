// DRIVE AMERICA — tests/world.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Network: every road has >=2 points and non-zero length', () => {
    const net = DA.network.generate(DA.prng.createPRNG('w'), { half: 800, spacing: 300 });
    for (const r of net.roads) {
      if (r.points.length < 2) throw new Error('road ' + r.id + ' has <2 points');
      for (let i = 0; i < r.points.length - 1; i++) {
        const len = Math.hypot(r.points[i + 1][0] - r.points[i][0], r.points[i + 1][2] - r.points[i][2]);
        if (len <= 0) throw new Error('road ' + r.id + ' has zero-length segment');
      }
    }
  }],
  ['Network: road graph is connected (BFS over shared endpoints)', () => {
    const net = DA.network.generate(DA.prng.createPRNG('w'), { half: 800, spacing: 300 });
    // Build adjacency over nodes: two nodes are connected if a road joins them.
    // Each road registers its endpoints as the same node key → adjacency by node.
    const visited = new Set();
    const stack = [net.nodes[0]];
    visited.add(net.nodes[0].id);
    while (stack.length) {
      const n = stack.pop();
      // neighboring nodes: those sharing a road
      const roadSet = new Set(n.roads);
      for (const other of net.nodes) {
        if (visited.has(other.id)) continue;
        if (other.roads.some((rid) => roadSet.has(rid))) {
          visited.add(other.id);
          stack.push(other);
        }
      }
    }
    if (visited.size !== net.nodes.length) {
      throw new Error('graph not connected: ' + visited.size + '/' + net.nodes.length);
    }
  }],
  ['sampleSurface: returns valid normal and height for arbitrary points', () => {
    const net = DA.network.generate(DA.prng.createPRNG('w'), { half: 800, spacing: 300 });
    const terr = DA.terrain.createTerrain(net, DA.prng.createPRNG('w'));
    const s = terr.sampleSurface(12.5, -40.2);
    if (typeof s.height !== 'number' || Number.isNaN(s.height)) throw new Error('bad height');
    if (s.normal.length !== 3) throw new Error('bad normal');
    const nl = Math.hypot(s.normal[0], s.normal[1], s.normal[2]);
    if (Math.abs(nl - 1) > 0.01) throw new Error('normal not unit length: ' + nl);
  }],
  ['sampleSurface: on-road detection matches road width', () => {
    const net = DA.network.generate(DA.prng.createPRNG('w2'), { half: 800, spacing: 300 });
    const terr = DA.terrain.createTerrain(net, DA.prng.createPRNG('w2'));
    // Find a point on a road centerline and verify onRoad true; far point false.
    const r = net.roads.find((rd) => rd.points.length >= 2);
    const cp = r.points[0];
    const on = terr.sampleSurface(cp[0], cp[2]);
    if (!on.onRoad) throw new Error('centerline point not detected as on-road');
    if (on.surfaceType !== r.surface.type) throw new Error('surface type mismatch');
    const far = terr.sampleSurface(cp[0] + 5000, cp[2] + 5000);
    if (far.onRoad) throw new Error('far point incorrectly on-road');
  }],
  ['Terrain height is deterministic for the same seed', () => {
    const net = DA.network.generate(DA.prng.createPRNG('d'), { half: 800, spacing: 300 });
    const t1 = DA.terrain.createTerrain(net, DA.prng.createPRNG('d'));
    const t2 = DA.terrain.createTerrain(net, DA.prng.createPRNG('d'));
    for (let i = 0; i < 50; i++) {
      const x = (Math.random() - 0.5) * 1600, z = (Math.random() - 0.5) * 1600;
      // note: Math.random only picks sample coords, terrain itself is seeded
      const h1 = t1.terrainHeight(x, z), h2 = t2.terrainHeight(x, z);
      if (h1 !== h2) throw new Error('terrain height diverged at ' + i);
    }
  }],
];
