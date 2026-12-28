// DRIVE AMERICA — tests/chunks.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Chunks: generateChunk is deterministic for (seed, cx, cz)', () => {
    const opts = { size: 500, seed: 's1', half: 2000, spacing: 500, avenueCount: 12 };
    const a = DA.chunks.generateChunk(0, 0, opts);
    const b = DA.chunks.generateChunk(0, 0, opts);
    if (a.roads.length !== b.roads.length) throw new Error('road count differs');
    for (let i = 0; i < a.roads.length; i++) {
      const pa = a.roads[i].points, pb = b.roads[i].points;
      if (pa.length !== pb.length) throw new Error('point count differs at road ' + i);
      for (let j = 0; j < pa.length; j++) {
        if (pa[j][0] !== pb[j][0] || pa[j][2] !== pb[j][2]) throw new Error('geometry differs at road ' + i + ' point ' + j);
      }
    }
  }],
  ['Chunks: different chunk coords produce different road sets', () => {
    const opts = { size: 500, seed: 's1', half: 2000, spacing: 500, avenueCount: 12 };
    const a = DA.chunks.generateChunk(0, 0, opts);
    const b = DA.chunks.generateChunk(5, 5, opts);
    // They should not be identical road sets (different regions).
    const aIds = a.roads.map((r) => r.points[0][0]).sort();
    const bIds = b.roads.map((r) => r.points[0][0]).sort();
    let same = 0;
    for (const v of aIds) if (bIds.indexOf(v) >= 0) same++;
    if (same === aIds.length) throw new Error('two distant chunks produced identical road sets');
  }],
  ['Chunks: seam consistency — a road crossing a boundary is identical in both chunks', () => {
    const opts = { size: 500, seed: 'seam', half: 2000, spacing: 500, avenueCount: 8 };
    // chunk (0,0) covers x,z in [0,500]; chunk (1,0) covers [500,1000].
    // A vertical grid road at x=500 lies exactly on the boundary.
    const a = DA.chunks.generateChunk(0, 0, opts);
    const b = DA.chunks.generateChunk(1, 0, opts);
    // Find the vertical road at x=500 in both chunks (constant x, varying z).
    const findVert = (ch, x) => ch.roads.find((r) => {
      const pts = r.points;
      return pts.length >= 2 && Math.abs(pts[0][0] - x) < 1e-6 && Math.abs(pts[0][0] - pts[pts.length - 1][0]) < 1e-6;
    });
    const ra = findVert(a, 500), rb = findVert(b, 500);
    if (!ra || !rb) throw new Error('boundary road at x=500 not found in both chunks');
    // The road centerline x must match exactly (pure function of position).
    if (Math.abs(ra.points[0][0] - rb.points[0][0]) > 1e-9) throw new Error('boundary road x mismatch');
    if (ra.surface.type !== rb.surface.type) throw new Error('boundary road surface type mismatch');
  }],
  ['ChunkManager: loads chunks within loadRadius around a focal point', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 's1', half: 2000, spacing: 500, loadRadius: 2 });
    cm.update(250, 250); // chunk (0,0)
    const active = cm.activeChunks();
    // With loadRadius 2 diamond, expected count = 1 + 4 + 8 = 13
    if (active.length !== 13) throw new Error('expected 13 active chunks, got ' + active.length);
    const hasCenter = active.some((c) => c.cx === 0 && c.cz === 0);
    if (!hasCenter) throw new Error('center chunk not loaded');
  }],
  ['ChunkManager: unloads chunks outside loadRadius on update', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 's1', half: 2000, spacing: 500, loadRadius: 1 });
    cm.update(250, 250);           // chunk (0,0), radius 1 -> 5 chunks
    const first = cm.activeChunks().length;
    if (first !== 5) throw new Error('expected 5 chunks, got ' + first);
    cm.update(5000, 5000);         // far away -> chunk (10,10)
    const now = cm.activeChunks();
    if (now.some((c) => c.cx === 0 && c.cz === 0)) throw new Error('old chunk (0,0) was not unloaded');
    if (!now.some((c) => c.cx === 10 && c.cz === 10)) throw new Error('new chunk (10,10) not loaded');
  }],
  ['Terrain: sampleSurface works with a chunk manager (streamed road lookup)', () => {
    const net = DA.network.generate(DA.prng.createPRNG('stream'), { half: 2000, spacing: 500 });
    const terr = DA.terrain.createTerrain(net, DA.prng.createPRNG('stream'), { terrainAmp: 40 });
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'stream', half: 2000, spacing: 500, loadRadius: 2 });
    terr.setChunkManager(cm);
    cm.update(250, 250);
    // sample a point on the chunk-center grid intersection (0,0) — should be on a road
    const s = terr.sampleSurface(0, 0);
    if (typeof s.height !== 'number' || Number.isNaN(s.height)) throw new Error('bad height with chunk manager');
    if (!s.onRoad) throw new Error('grid intersection not detected as on-road under chunk manager');
  }],
  ['Terrain: chunk-mode and full-network sampleSurface agree on road data', () => {
    const seed = 'agree';
    const net = DA.network.generate(DA.prng.createPRNG(seed), { half: 2000, spacing: 500 });
    const fullTerr = DA.terrain.createTerrain(net, DA.prng.createPRNG(seed), { terrainAmp: 40 });
    const cmTerr = DA.terrain.createTerrain(net, DA.prng.createPRNG(seed), { terrainAmp: 40 });
    const cm = DA.chunks.createChunkManager({ size: 500, seed: seed, half: 2000, spacing: 500, loadRadius: 2 });
    cmTerr.setChunkManager(cm);
    cm.update(250, 250);
    // Road data (onRoad, surfaceType, speedLimit) must agree between modes.
    // Height representation differs (heightfield vs noise) but each is internally consistent.
    for (const [x, z] of [[0, 0], [250, 250], [100, 400]]) {
      const a = fullTerr.sampleSurface(x, z);
      const b = cmTerr.sampleSurface(x, z);
      if (a.onRoad !== b.onRoad) throw new Error('onRoad mismatch at (' + x + ',' + z + ')');
      if (a.surfaceType !== b.surfaceType) throw new Error('surfaceType mismatch at (' + x + ',' + z + ')');
    }
  }],
  ['Heightfield: generateHeightfield is deterministic for a chunk', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'hf', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const a = DA.heightfield.generateHeightfield(ch, { seed: 'hf', resolution: 16 });
    const b = DA.heightfield.generateHeightfield(ch, { seed: 'hf', resolution: 16 });
    if (a.heights.length !== b.heights.length) throw new Error('height array length differs');
    for (let i = 0; i < a.heights.length; i++) {
      if (a.heights[i] !== b.heights[i]) throw new Error('height differs at ' + i);
    }
  }],
  ['Heightfield: heights vary across the chunk (terrain is not flat)', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'hf2', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const hf = DA.heightfield.generateHeightfield(ch, { seed: 'hf2', resolution: 16 });
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < hf.heights.length; i++) {
      if (hf.heights[i] < min) min = hf.heights[i];
      if (hf.heights[i] > max) max = hf.heights[i];
    }
    if (max - min < 1) throw new Error('terrain too flat: range=' + (max - min).toFixed(2));
  }],
  ['Heightfield: grades (slopes) are non-negative and finite', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'hf3', half: 2000, spacing: 500 });
    const ch = cm.get(0, 0);
    const hf = DA.heightfield.generateHeightfield(ch, { seed: 'hf3', resolution: 16 });
    for (let i = 0; i < hf.grades.length; i++) {
      if (!(hf.grades[i] >= 0)) throw new Error('negative grade at ' + i);
      if (!Number.isFinite(hf.grades[i])) throw new Error('non-finite grade at ' + i);
    }
  }],
  ['Heightfield: sampleHeightfield is seam-consistent at chunk boundary', () => {
    const cm = DA.chunks.createChunkManager({ size: 500, seed: 'hf4', half: 2000, spacing: 500 });
    // chunk (0,0) covers [0,500]; chunk (1,0) covers [500,1000]. Sample the
    // boundary x=500 in both — heights must match (pure function of position/seed).
    const a = cm.get(0, 0).getHeightfield();
    const b = cm.get(1, 0).getHeightfield();
    const hA = DA.heightfield.sampleHeightfield(a, 500, 250);
    const hB = DA.heightfield.sampleHeightfield(b, 500, 250);
    if (Math.abs(hA - hB) > 1e-6) throw new Error('heightfield seam mismatch: ' + hA + ' vs ' + hB);
  }],
];
