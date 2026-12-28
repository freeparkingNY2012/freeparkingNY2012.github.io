// Drive America — chunk grid and generation pipeline (task 2.3.1.1).
// Assembles a complete, deterministic chunk payload (terrain, roads,
// vegetation, roadside, buildings, surfaces) from the sub-systems.
// Pure; DOM-free.
DA.worldChunks = (function () {
  "use strict";

  class World {
    constructor(seed, config) {
      this.seed = (seed >>> 0) || 1;
      const cfg = config || {};
      this.chunkSize = cfg.chunkSize || 64;
      this.terrainRes = cfg.terrainResolution || 33;
      this.regionSize = cfg.regionSize || 2400;

      this.terrain = DA.terrain.create(this.seed, this.chunkSize, this.terrainRes);
      this.classifier = DA.terrainClass.create(this.seed, this.terrain);
      this.graph = DA.roadGraph.create(this.seed, this.regionSize).generate();
      this.geometry = DA.roadGeometry.create(this.seed, this.graph, this.terrain).build();
      this.surface = DA.roadSurface.create(this.seed, this.geometry, this.classifier).build();
      this.vegetation = DA.vegetation.create(this.seed, this.terrain, this.classifier, 1.0);
      this.roadside = DA.roadside.create(this.seed, this.geometry);
      this.districts = DA.districts.create(this.seed, this.terrain, this.classifier);
      this._chunkCache = new Map();
    }

    // Build a complete chunk payload. Deterministic per (seed, cx, cy).
    chunk(cx, cy) {
      const key = cx + "," + cy;
      const cached = this._chunkCache.get(key);
      if (cached) return cached;

      const size = this.chunkSize;
      const x0 = cx * size, y0 = cy * size;
      const bounds = { minX: x0, maxX: x0 + size, minY: y0, maxY: y0 + size };

      // Road segments intersecting the chunk.
      const roads = [];
      for (const seg of this.geometry.segments) {
        const sx = Math.min(seg.from.x, seg.to.x), ex = Math.max(seg.from.x, seg.to.x);
        const sy = Math.min(seg.from.y, seg.to.y), ey = Math.max(seg.from.y, seg.to.y);
        if (ex < bounds.minX - 1 || sx > bounds.maxX + 1 ||
            ey < bounds.minY - 1 || sy > bounds.maxY + 1) continue;
        roads.push({
          edge: seg.edge,
          from: { x: seg.from.x, y: seg.from.y, id: seg.from.id },
          to: { x: seg.to.x, y: seg.to.y, id: seg.to.id },
          dir: seg.dir.slice(),
          length: seg.length,
          class: seg.class,
          width: seg.width,
          lanes: seg.lanes,
          speedLimit: seg.speedLimit,
          elevation: seg.elevation,
          banking: seg.banking,
          surface: {
            friction: this.surface.ofEdge(seg.edge).surface.friction,
            material: this.surface.ofEdge(seg.edge).surface.material,
          },
        });
      }

      const roadCheck = (x, y) => {
        for (const rec of this.surface.segments) {
          if (this.surface.pointToSegment(rec.segment, x, y).onRoad) return true;
        }
        return false;
      };

      const payload = {
        cx, cy,
        size,
        bounds,
        terrain: this.terrain.chunk(cx, cy),
        roads,
        vegetation: this.vegetation.generateChunk(cx, cy, size, roadCheck),
        roadside: this.roadside.generate(this.geometry.segments, bounds),
        buildings: this.districts.generateChunk(cx, cy, size, roadCheck),
      };
      this._chunkCache.set(key, payload);
      return payload;
    }

    clearCache() {
      this._chunkCache.clear();
    }
  }

  function create(seed, config) {
    return new World(seed, config);
  }

  return { World, create };
})();
