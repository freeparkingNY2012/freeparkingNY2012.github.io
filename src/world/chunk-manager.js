// Deterministic streamed chunk manager for roadside props, buildings, trees, and markings.

import { createPRNG, hashCoords } from '../core/prng.js';
import { getTerrainHeight, queryRoadAt } from './road-network.js';

export const CHUNK_SIZE = 120; // meters

export function generateChunkData(seed, cx, cz) {
  const rng = createPRNG(hashCoords(seed, cx, cz, 101));
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;

  const props = [];
  const treeCount = 14;
  for (let i = 0; i < treeCount; i++) {
    const x = originX + rng.range(4, CHUNK_SIZE - 4);
    const z = originZ + rng.range(4, CHUNK_SIZE - 4);
    const info = queryRoadAt(x, z, seed);
    if (info.onRoad || info.onShoulder || info.distToCenter < 18) continue;
    props.push({
      kind: rng.next() > 0.25 ? 'pine' : 'oak',
      x,
      y: info.height,
      z,
      scale: rng.range(0.8, 1.65),
      rotY: rng.range(0, Math.PI * 2),
      colorTint: rng.range(0.85, 1.15),
    });
  }

  // Place roadside buildings in suburban/commercial clusters near intersections.
  const bldgCount = (Math.abs(cx) % 3 === 0 || Math.abs(cz) % 4 === 0) ? 3 : 1;
  for (let i = 0; i < bldgCount; i++) {
    const x = originX + rng.range(16, CHUNK_SIZE - 16);
    const z = originZ + rng.range(16, CHUNK_SIZE - 16);
    const info = queryRoadAt(x, z, seed);
    if (info.onRoad || info.onShoulder || info.distToCenter < 26) continue;
    const isTall = rng.next() > 0.72;
    props.push({
      kind: 'building',
      x,
      y: info.height,
      z,
      w: rng.range(10, 22),
      h: isTall ? rng.range(16, 36) : rng.range(5, 12),
      d: rng.range(10, 22),
      rotY: rng.next() > 0.5 ? 0 : Math.PI * 0.5,
      color: rng.pick([
        [0.62, 0.58, 0.53],
        [0.48, 0.52, 0.57],
        [0.72, 0.64, 0.55],
        [0.55, 0.44, 0.40],
        [0.42, 0.46, 0.50],
      ]),
    });
  }

  return {
    key: `${cx},${cz}`,
    cx,
    cz,
    originX,
    originZ,
    centerY: getTerrainHeight(originX + CHUNK_SIZE * 0.5, originZ + CHUNK_SIZE * 0.5, seed),
    props,
  };
}

export function createChunkManager(seed, radius = 3) {
  const cache = new Map();
  let currentSeed = seed;
  let activeRadius = radius;

  return {
    setSeed(newSeed) {
      if (newSeed !== currentSeed) {
        currentSeed = newSeed;
        cache.clear();
      }
    },
    setRadius(r) {
      activeRadius = Math.max(1, Math.min(5, r | 0));
    },
    update(px, pz) {
      const pcx = Math.floor(px / CHUNK_SIZE);
      const pcz = Math.floor(pz / CHUNK_SIZE);
      const keep = new Set();
      const chunks = [];

      for (let dz = -activeRadius; dz <= activeRadius; dz++) {
        for (let dx = -activeRadius; dx <= activeRadius; dx++) {
          const cx = pcx + dx;
          const cz = pcz + dz;
          const key = `${cx},${cz}`;
          keep.add(key);
          if (!cache.has(key)) {
            cache.set(key, generateChunkData(currentSeed, cx, cz));
          }
          chunks.push(cache.get(key));
        }
      }

      // Evict far chunks to bound memory.
      for (const k of cache.keys()) {
        if (!keep.has(k)) cache.delete(k);
      }
      return chunks;
    },
    getLoadedCount() {
      return cache.size;
    },
  };
}
