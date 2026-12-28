// DRIVE AMERICA — render/terrainmesh.js
// Terrain mesh generation and LOD (SPEC §5.7, issue #264). Generates an elevated
// terrain mesh from a chunk's heightfield, with distance-based LOD: vertex density
// decreases for chunks far from the focal point (camera/vehicle). Deterministic.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.terrainmesh = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // LOD levels: resolution multiplier per distance band. Close = full res, far =
  // reduced res. Returns the step (in heightfield cells) for a given distance.
  const LOD_BANDS = [
    { dist: 600, step: 1 },   // close: every cell
    { dist: 1400, step: 2 },  // medium: skip every other cell
    { dist: 2600, step: 4 },  // far: coarse
    { dist: Infinity, step: 8 }, // very far: very coarse
  ];

  function lodStepForDistance(dist) {
    for (const band of LOD_BANDS) {
      if (dist < band.dist) return band.step;
    }
    return LOD_BANDS[LOD_BANDS.length - 1].step;
  }

  // Generate a terrain mesh for a heightfield. focalX/focalZ set the LOD center.
  // Returns {positions, normals, indices} or null if degenerate.
  function generateTerrainMesh(hf, focalX, focalZ) {
    const res = hf.resolution;
    const b = hf.bounds;
    const step = lodStepForDistance(Math.hypot(focalX - (b.minX + b.maxX) / 2, focalZ - (b.minZ + b.maxZ) / 2));

    // Build a simplified grid using the LOD step.
    const cols = Math.floor((res - 1) / step) + 1;
    const rows = cols;
    const positions = [];
    const normals = [];
    const indices = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sr = Math.min(res - 1, r * step);
        const sc = Math.min(res - 1, c * step);
        const x = b.minX + (sc / (res - 1)) * (b.maxX - b.minX);
        const z = b.minZ + (sr / (res - 1)) * (b.maxZ - b.minZ);
        const y = hf.heights[sr * res + sc];
        positions.push(x, y, z);
        // placeholder normal (computed below)
        normals.push(0, 1, 0);
      }
    }

    // Compute normals from the heightfield gradient (finite differences).
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sr = Math.min(res - 1, r * step);
        const sc = Math.min(res - 1, c * step);
        const h0 = hf.heights[sr * res + sc];
        const hx = Math.min(res - 1, sc + step);
        const hz = Math.min(res - 1, sr + step);
        const hRight = hf.heights[sr * res + hx];
        const hDown = hf.heights[hz * res + sc];
        const dx = (hRight - h0) / ((hx - sc) * hf.stepX || 1);
        const dz = (hDown - h0) / ((hz - sr) * hf.stepZ || 1);
        const nx = -dx, nz = -dz;
        const len = Math.hypot(nx, 1, nz) || 1;
        normals[(r * cols + c) * 3 + 0] = nx / len;
        normals[(r * cols + c) * 3 + 1] = 1 / len;
        normals[(r * cols + c) * 3 + 2] = nz / len;
      }
    }

    // Triangulate the grid.
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b2 = a + 1;
        const c2 = a + cols;
        const d = c2 + 1;
        indices.push(a, c2, b2, b2, c2, d);
      }
    }

    if (!positions.length) return null;
    return { positions: positions, normals: normals, indices: indices };
  }

  return { generateTerrainMesh: generateTerrainMesh, lodStepForDistance: lodStepForDistance, LOD_BANDS: LOD_BANDS };
});
