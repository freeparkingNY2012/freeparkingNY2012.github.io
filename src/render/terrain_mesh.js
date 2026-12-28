// Drive America — terrain mesh generation and LOD (task 3.3.1.1).
// Converts heightfield chunks into triangle meshes with computed normals,
// and selects LOD levels by camera distance. DOM-free mesh data.
DA.renderTerrainMesh = (function () {
  "use strict";

  const LOD_LEVELS = [
    { level: 0, step: 1, label: "full" },
    { level: 1, step: 2, label: "half" },
    { level: 2, step: 4, label: "quarter" },
    { level: 3, step: 8, label: "eighth" },
  ];

  // Pick the LOD level for a given camera distance (world units).
  function lodForDistance(distance) {
    const thresholds = [200, 400, 700, 1200];
    for (let i = 0; i < thresholds.length; i++) {
      if (distance < thresholds[i]) return i;
    }
    return LOD_LEVELS.length - 1;
  }

  // Build a mesh from a heightfield chunk.
  // chunk: { size, heights: Float32Array, width/height in cells }.
  // lodStep: grid sub-sampling factor (1 = full resolution).
  function buildMesh(chunk, lodStep) {
    const step = lodStep || 1;
    const size = chunk.size;
    const src = chunk.heights;
    const srcRes = Math.sqrt(src.length); // cells per side
    // Sampled grid resolution for this LOD.
    const cells = Math.max(2, Math.floor((srcRes - 1) / step) + 1);
    const positions = [];
    const normals = [];
    const indices = [];

    // Sample heights at the LOD grid.
    const h = new Float32Array(cells * cells);
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const sy = Math.min(srcRes - 1, Math.round(j * step));
        const sx = Math.min(srcRes - 1, Math.round(i * step));
        h[j * cells + i] = src[sy * srcRes + sx];
      }
    }

    const cellSize = size / (srcRes - 1);
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const x = i * cellSize;
        const z = j * cellSize;
        const y = h[j * cells + i];
        positions.push(x, y, z);
        // Normal from central differences on the sampled heightfield.
        let nx = 0, ny = 1, nz = 0;
        if (cells > 2) {
          const hl = h[j * cells + Math.max(0, i - 1)];
          const hr = h[j * cells + Math.min(cells - 1, i + 1)];
          const hd = h[Math.max(0, j - 1) * cells + i];
          const hu = h[Math.min(cells - 1, j + 1) * cells + i];
          // Gradient points uphill; the normal is perpendicular to it.
          nx = (hl - hr) / (2.0 * cellSize);
          nz = (hd - hu) / (2.0 * cellSize);
          ny = 1.0;
        }
        const m = Math.hypot(nx, ny, nz) || 1;
        normals.push(nx / m, ny / m, nz / m);
      }
    }

    for (let j = 0; j < cells - 1; j++) {
      for (let i = 0; i < cells - 1; i++) {
        const a = j * cells + i;
        const b = j * cells + (i + 1);
        const c = (j + 1) * cells + i;
        const d = (j + 1) * cells + (i + 1);
        // Two triangles, winding consistent with upward-facing normals.
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint32Array(indices),
      lod: lodForDistance(0), // filled by caller path; see lodForDistance
      cells,
      triangleCount: indices.length / 3,
    };
  }

  // Build the mesh at the LOD appropriate for a camera distance.
  function buildMeshAtLOD(chunk, distance) {
    const level = lodForDistance(distance);
    const mesh = buildMesh(chunk, LOD_LEVELS[level].step);
    mesh.lod = level;
    return mesh;
  }

  // Deterministic per-chunk mesh cache keyed by (cx, cy, lod).
  function meshCacheKey(cx, cy, lod) {
    return cx + "," + cy + ":" + lod;
  }

  class TerrainMeshBuilder {
    constructor() {
      this._cache = new Map();
    }

    meshFor(chunk, distance) {
      const level = lodForDistance(distance);
      const key = meshCacheKey(chunk.cx, chunk.cy, level);
      const cached = this._cache.get(key);
      if (cached) return cached;
      const mesh = buildMesh(chunk, LOD_LEVELS[level].step);
      mesh.lod = level;
      this._cache.set(key, mesh);
      return mesh;
    }

    clear() {
      this._cache.clear();
    }
  }

  return { LOD_LEVELS, lodForDistance, buildMesh, buildMeshAtLOD, TerrainMeshBuilder, meshCacheKey };
})();
