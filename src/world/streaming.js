// Drive America — predictive chunk loading (task 2.3.2.1).
// Manages the active chunk set around the player: loads the neighborhood,
// unloads distant chunks, and prefetches ahead of the travel direction.
// Pure policy layer; DOM-free.
DA.streaming = (function () {
  "use strict";

  class StreamingController {
    constructor(chunkSize, radiusChunks, unloadMargin) {
      this.chunkSize = chunkSize || 64;
      this.radius = radiusChunks || 3;
      this.unloadMargin = unloadMargin === undefined ? 1.5 : unloadMargin;
      this.active = new Set(); // "cx,cy" keys
    }

    key(cx, cy) { return cx + "," + cy; }

    // Neighborhood chunk coordinates around a world position.
    neighborhood(x, y) {
      const size = this.chunkSize;
      const cx = Math.floor(x / size);
      const cy = Math.floor(y / size);
      const out = [];
      for (let i = -this.radius; i <= this.radius; i++) {
        for (let j = -this.radius; j <= this.radius; j++) {
          out.push([cx + i, cy + j]);
        }
      }
      return out;
    }

    // Predictive neighborhood: extends one extra ring in the travel
    // direction (vx, vy). Returns chunk coordinates to consider loading.
    predictiveNeighborhood(x, y, vx, vy) {
      const base = this.neighborhood(x, y);
      const size = this.chunkSize;
      const speed = Math.sqrt(vx * vx + vy * vy);
      if (speed < 1e-6) return base;
      const dir = [vx / speed, vy / speed];
      const extra = this.radius + 1;
      const cx = Math.floor(x / size), cy = Math.floor(y / size);
      // Sample points along the direction to collect extra chunks.
      const extras = new Map();
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const px = x + dir[0] * size * (this.radius + s * 0.75);
        const py = y + dir[1] * size * (this.radius + s * 0.75);
        const ex = Math.floor(px / size), ey = Math.floor(py / size);
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            extras.set(this.key(ex + i, ey + j), [ex + i, ey + j]);
          }
        }
      }
      const seen = new Map();
      for (const [cx0, cy0] of base) seen.set(this.key(cx0, cy0), [cx0, cy0]);
      for (const [k, v] of extras) if (!seen.has(k)) seen.set(k, v);
      return [...seen.values()];
    }

    // Compute load/unload decisions for the current frame.
    // Returns { toLoad: [[cx,cy]...], toUnload: [[cx,cy]...] }.
    update(x, y, vx, vy, activeSet) {
      const active = activeSet || this.active;
      const desired = new Map();
      for (const [cx, cy] of this.predictiveNeighborhood(x, y, vx || 0, vy || 0)) {
        desired.set(this.key(cx, cy), [cx, cy]);
      }
      const toLoad = [];
      const toUnload = [];
      for (const [k, coords] of desired) {
        if (!active.has(k)) toLoad.push(coords);
      }
      const maxDist = (this.radius * this.unloadMargin + 1) * this.chunkSize;
      for (const k of active) {
        if (!desired.has(k)) {
          // Chunk no longer in the desired set: unload.
          const parts = k.split(",");
          toUnload.push([parseInt(parts[0], 10), parseInt(parts[1], 10)]);
        }
      }
      void maxDist;
      if (activeSet) {
        // When an external set is provided, keep it authoritative.
        for (const [k, coords] of desired) activeSet.add(k);
        for (const [cx, cy] of toUnload) activeSet.delete(this.key(cx, cy));
      } else {
        for (const [k, coords] of desired) this.active.add(k);
        for (const [cx, cy] of toUnload) this.active.delete(this.key(cx, cy));
      }
      return { toLoad, toUnload };
    }

    clear() {
      this.active.clear();
    }
  }

  function create(chunkSize, radiusChunks, unloadMargin) {
    return new StreamingController(chunkSize, radiusChunks, unloadMargin);
  }

  return { StreamingController, create };
})();
