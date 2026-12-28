// Drive America — heightfield and chunk terrain data (task 2.1.2.1).
// Heightfields are sampled from the global seeded noise, so adjacent chunks
// agree on shared boundary samples by construction. Pure; DOM-free.
DA.terrain = (function () {
  "use strict";

  class Terrain {
    constructor(seed, chunkSize, resolution) {
      this.seed = (seed >>> 0) || 1;
      this.chunkSize = chunkSize || 64;
      this.resolution = resolution || 33; // samples per chunk edge
      this._noise = DA.terrainNoise.create(this.seed);
      this._chunkCache = new Map();
    }

    // World-space elevation (meters-ish) at any point.
    heightAt(x, y) {
      return this._noise.elevation(x, y);
    }

    // World-space grade (slope angle, radians) at any point.
    gradeAt(x, y) {
      return this._noise.grade(x, y, 1.5);
    }

    // Generate (or fetch cached) chunk heightfield data.
    // Returns { cx, cy, size, resolution, heights: Float32Array, min, max }.
    chunk(cx, cy) {
      const key = cx + "," + cy;
      const cached = this._chunkCache.get(key);
      if (cached) return cached;

      const size = this.chunkSize;
      const res = this.resolution;
      const heights = new Float32Array(res * res);
      const x0 = cx * size, y0 = cy * size;
      for (let j = 0; j < res; j++) {
        for (let i = 0; i < res; i++) {
          // Sample at grid cell centers.
          const wx = x0 + ((i + 0.5) / res) * size;
          const wy = y0 + ((j + 0.5) / res) * size;
          // Store as Float32; min/max must be computed from the stored
          // (rounded) values so bounds always contain every sample.
          heights[j * res + i] = this._noise.elevation(wx, wy);
        }
      }
      let min = Infinity, max = -Infinity;
      for (let i = 0; i < heights.length; i++) {
        const h = heights[i];
        if (h < min) min = h;
        if (h > max) max = h;
      }
      const data = { cx, cy, size, resolution: res, heights, min, max, key };
      this._chunkCache.set(key, data);
      return data;
    }

    // Bilinear sample of a chunk's heightfield at local coordinates [0,1].
    sampleChunk(chunk, ux, uy) {
      const res = chunk.resolution;
      const fx = DA.math.util.clamp(ux, 0, 0.999999) * (res - 1);
      const fy = DA.math.util.clamp(uy, 0, 0.999999) * (res - 1);
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy;
      const h00 = chunk.heights[iy * res + ix];
      const h10 = chunk.heights[iy * res + Math.min(ix + 1, res - 1)];
      const h01 = chunk.heights[Math.min(iy + 1, res - 1) * res + ix];
      const h11 = chunk.heights[Math.min(iy + 1, res - 1) * res + Math.min(ix + 1, res - 1)];
      const top = h00 + (h10 - h00) * tx;
      const bottom = h01 + (h11 - h01) * tx;
      return top + (bottom - top) * ty;
    }

    // Clear cached chunks (used by streaming/regeneration).
    clearCache() {
      this._chunkCache.clear();
    }
  }

  function create(seed, chunkSize, resolution) {
    return new Terrain(seed, chunkSize, resolution);
  }

  return { Terrain, create };
})();
