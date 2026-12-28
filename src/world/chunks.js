// DRIVE AMERICA — world/chunks.js
// Chunk grid and generation pipeline (SPEC §3.2, issues #240/#29). Divides the world
// into fixed-size chunks, generates each chunk's road geometry deterministically via
// network.roadsInRegion, and streams chunks in/out around a focal point.
//
// Seam consistency: road centerlines and terrain heights are pure functions of
// position/seed, so a road crossing a chunk boundary is generated identically by both
// chunks that overlap it. Meshes are clipped to the chunk bounds at render time.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.chunks = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function chunkKey(cx, cz) { return cx + ',' + cz; }

  // Build a chunk: returns roads (clipped centerlines within bounds) + a terrain
  // height function reference. Deterministic for (seed, cx, cz).
  function generateChunk(cx, cz, options) {
    options = options || {};
    const size = options.size || 500;          // chunk edge length
    const seed = options.seed || 'drive-america';
    const half = options.half || 2000;
    const spacing = options.spacing || 500;
    const avenueCount = options.avenueCount != null ? options.avenueCount : 24;

    const minX = cx * size, minZ = cz * size;
    const maxX = minX + size, maxZ = minZ + size;

    // Generate roads overlapping this chunk's bounds (with a margin so roads that
    // just cross the boundary are present in both adjacent chunks — seam-safe).
    const margin = spacing;
    const roads = DA.network.roadsInRegion(null, {
      half: half, spacing: spacing, avenueCount: avenueCount, seed: seed,
    }, minX - margin, minZ - margin, maxX + margin, maxZ + margin);

    return {
      cx: cx, cz: cz,
      bounds: { minX: minX, minZ: minZ, maxX: maxX, maxZ: maxZ },
      size: size,
      roads: roads,
      intersections: DA.intersections.generateIntersections(roads, options),
      getStructures: function (terrainHeight) {
        if (!this._structures) {
          this._structures = DA.structures.generateChunkStructures(this, terrainHeight, options);
        }
        return this._structures;
      },
      // Heightfield terrain data (deterministic per seed+chunk). Generated lazily
      // via getHeightfield() to avoid cost when only roads are needed.
      heightfield: null,
      getHeightfield: function () {
        if (!this.heightfield) {
          this.heightfield = DA.heightfield.generateHeightfield(this, {
            seed: options.seed, resolution: options.heightfieldResolution || 32,
          });
        }
        return this.heightfield;
      },
    };
  }

  // ChunkManager: generates chunks on demand, caches active ones, unloads distant ones.
  function createChunkManager(options) {
    options = options || {};
    const size = options.size || 500;
    const seed = options.seed || 'drive-america';
    const half = options.half || 2000;
    const spacing = options.spacing || 500;
    const avenueCount = options.avenueCount != null ? options.avenueCount : 24;
    const loadRadius = options.loadRadius || 2; // chunks loaded around focal point
    const maxActive = options.maxActive || 9;

    const cache = new Map(); // key -> chunk
    let focalX = 0, focalZ = 0;

    function get(cx, cz) {
      const k = chunkKey(cx, cz);
      let ch = cache.get(k);
      if (!ch) {
        ch = generateChunk(cx, cz, { size: size, seed: seed, half: half, spacing: spacing, avenueCount: avenueCount });
        cache.set(k, ch);
      }
      return ch;
    }

    // Update: given a focal world position (and optional velocity), ensure chunks
    // within loadRadius are loaded and evict chunks outside the radius + a buffer.
    // Predictive loading: when a velocity is supplied, the load area is extended
    // ahead of the vehicle in its travel direction so chunks are ready before arrival.
    function update(worldX, worldZ, vx, vz) {
      focalX = worldX; focalZ = worldZ;
      const fcx = Math.floor(worldX / size);
      const fcz = Math.floor(worldZ / size);

      // Predictive lead: extend the load radius ahead of travel direction.
      let leadX = 0, leadZ = 0;
      if (vx !== undefined && vz !== undefined) {
        const speed = Math.hypot(vx, vz);
        if (speed > 0.5) {
          // chunks of lead distance ahead, scaled by speed but capped
          const leadChunks = Math.min(Math.ceil(speed / (size * 0.5)), 3);
          leadX = Math.round((vx / speed) * leadChunks);
          leadZ = Math.round((vz / speed) * leadChunks);
        }
      }

      const desired = new Set();
      for (let dx = -loadRadius - Math.abs(leadX); dx <= loadRadius + Math.abs(leadX); dx++) {
        for (let dz = -loadRadius - Math.abs(leadZ); dz <= loadRadius + Math.abs(leadZ); dz++) {
          // diamond radius (offset by the predictive lead) to keep active count bounded
          const off = Math.abs(dx - leadX) + Math.abs(dz - leadZ);
          if (off <= loadRadius) {
            desired.add(chunkKey(fcx + dx, fcz + dz));
          }
        }
      }
      // Evict chunks not in desired
      for (const k of Array.from(cache.keys())) {
        if (!desired.has(k)) cache.delete(k);
      }
      // Ensure desired chunks exist
      for (const k of desired) {
        const [cx, cz] = k.split(',').map(Number);
        get(cx, cz);
      }
      return activeChunks();
    }

    function activeChunks() {
      return Array.from(cache.values());
    }

    function unloadAll() { cache.clear(); }

    return {
      get: get, update: update, activeChunks: activeChunks, unloadAll: unloadAll,
      get size() { return size; },
      get seed() { return seed; },
    };
  }

  return { generateChunk: generateChunk, createChunkManager: createChunkManager, chunkKey: chunkKey };
});
