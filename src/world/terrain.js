// DRIVE AMERICA — world/terrain.js
// Terrain height + sampleSurface() — the single source of truth for rendering,
// collision, and navigation (DEC-002, SPEC §3.2, §6.9).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.terrain = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

    // Build a terrain evaluator bound to a road network.
    // Returns: sampleSurface(x, z) -> {height, normal, onRoad, surfaceType, speedLimit}
    // If a chunk manager is supplied, road lookup streams from active chunks (seam-
    // consistent because roads are pure functions of position/seed).
    function createTerrain(network, prng, options) {
      options = options || {};
      const noise = DA.math.makeNoise(prng, options.gridSize || 256);
      const half = network.half;
      const terrainScale = options.terrainScale || 0.0016;   // noise frequency
      const terrainAmp = options.terrainAmp || 60;           // meters, gentle
      const roadHalfWidthExtra = 1.5;                          // crown/edge tolerance

      let chunkManager = options.chunkManager || null;

      // Terrain height. When a chunk heightfield is available, sample it (bilinear,
      // seam-consistent); otherwise fall back to deterministic multi-octave noise.
      function terrainHeight(x, z) {
        if (chunkManager) {
          const size = chunkManager.size;
          const ch = chunkManager.get(Math.floor(x / size), Math.floor(z / size));
          const hf = ch.getHeightfield();
          return DA.heightfield.sampleHeightfield(hf, x, z);
        }
        // multi-octave for smoother variation, all deterministic
        let h = 0, amp = 1, freq = terrainScale, sum = 0;
        for (let o = 0; o < 3; o++) {
          h += noise(x * freq, z * freq) * amp;
          sum += amp;
          amp *= 0.5; freq *= 2;
        }
        return (h / sum) * terrainAmp;
      }

      // Resolve the set of candidate roads near (x,z). In chunk mode, query the
      // chunk containing the point plus its 8 neighbors (roads crossing boundaries
      // are generated identically by both chunks — seam-safe).
      function candidateRoads(x, z) {
        if (chunkManager) {
          const size = chunkManager.size;
          const fcx = Math.floor(x / size), fcz = Math.floor(z / size);
          const out = [];
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              const ch = chunkManager.get(fcx + dx, fcz + dz);
              for (const r of ch.roads) out.push(r);
            }
          }
          return out;
        }
        // Fallback: full-network spatial hash
        const cell = network.cell;
        const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
        const out = [];
        for (let gx = cx - 1; gx <= cx + 1; gx++) {
          for (let gz = cz - 1; gz <= cz + 1; gz++) {
            const k = gx + ',' + gz;
            const v = network.index.get(k);
            if (v) for (const id of v) out.push(network.roads[id]);
          }
        }
        return out;
      }

      // Sample the surface at world (x,z). Height is terrain (raised under roads),
      // surfaceType/speedLimit come from the nearest road if within its width.
      function sampleSurface(x, z) {
        const candidates = candidateRoads(x, z);

        let onRoad = false, surfaceType = 'grass', speedLimit = null, roadHalf = 0;
        let roadH = 0;
        for (const r of candidates) {
          const c = DA.network.closestOnPolyline(r.points, x, z);
          if (c.dist <= r.width / 2 + roadHalfWidthExtra) {
            onRoad = true;
            surfaceType = r.surface.type;
            speedLimit = r.speedLimit;
            roadHalf = r.width / 2;
            // road surface sits a hair above terrain (crown)
            roadH = 0.6;
            break;
          }
        }

        const base = terrainHeight(x, z);
        const height = onRoad ? Math.max(base, roadH) : base;

        // normal from terrain gradient (finite difference), normalized in 3D
        const e = 1.5;
        const hx = terrainHeight(x + e, z), hz = terrainHeight(x, z + e);
        const gx = (hx - base) / e, gz = (hz - base) / e;
        const nl = Math.hypot(-gx, 1, -gz) || 1;
        const normal = [-gx / nl, 1 / nl, -gz / nl];

        return { height: height, normal: normal, onRoad: onRoad, surfaceType: surfaceType, speedLimit: speedLimit, roadHalf: roadHalf };
      }

      return {
        terrainHeight: terrainHeight,
        sampleSurface: sampleSurface,
        half: half,
        setChunkManager: function (cm) { chunkManager = cm; },
        getChunkManager: function () { return chunkManager; },
      };
    }

    return { createTerrain: createTerrain };
});
