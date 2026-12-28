// Drive America — vegetation placement data (task 2.4.1.1).
// Deterministic per-chunk placement of plants/trees from terrain class and
// noise, honoring density controls and avoiding roads. Pure; DOM-free.
DA.vegetation = (function () {
  "use strict";

  // Base placement density per terrain class (placements per grid cell).
  const DENSITY = {
    water: 0.0,
    rock: 0.06,
    forest: 1.0,
    meadow: 0.55,
    agriculture: 0.2,
    desert: 0.05,
    urban: 0.08,
  };

  const TYPES = {
    forest: ["tree", "tree", "bush"],
    meadow: ["grass", "grass", "bush"],
    agriculture: ["crop", "tree"],
    desert: ["cactus", "bush"],
    rock: ["rock", "scrub"],
    urban: ["tree", "shrub"],
    water: [],
  };

  class VegetationLayer {
    constructor(seed, terrain, classifier, densityScale) {
      this.seed = (seed >>> 0) || 1;
      this.terrain = terrain;
      this.classifier = classifier;
      this.densityScale = densityScale === undefined ? 1.0 : densityScale;
    }

    // Generate placements for a chunk. roadCheck(x, y) -> bool (on road).
    // Returns [{ x, y, type, scale, rotation, class }].
    generateChunk(cx, cy, chunkSize, roadCheck) {
      const size = chunkSize || 64;
      const rng = DA.rng.stream(this.seed, "vegetation:" + cx + "," + cy);
      const x0 = cx * size, y0 = cy * size;
      const placements = [];
      const cell = 4; // world units between placement attempts
      const attemptsX = Math.ceil(size / cell);
      const attemptsY = Math.ceil(size / cell);
      for (let i = 0; i < attemptsX; i++) {
        for (let j = 0; j < attemptsY; j++) {
          const wx = x0 + (i + rng.nextFloat()) * cell;
          const wy = y0 + (j + rng.nextFloat()) * cell;
          const cls = this.classifier.classify(wx, wy);
          const density = (DENSITY[cls.name] || 0) * this.densityScale;
          if (rng.nextFloat() > density) continue;
          if (roadCheck && roadCheck(wx, wy)) continue;
          const types = TYPES[cls.name];
          if (types.length === 0) continue;
          const type = types[rng.next() % types.length];
          placements.push({
            x: wx,
            y: wy,
            type,
            scale: 0.8 + rng.nextFloat() * 0.6,
            rotation: rng.nextFloat() * Math.PI * 2,
            class: cls.name,
          });
        }
      }
      return placements;
    }

    static get DENSITY() { return DENSITY; }
    static get TYPES() { return TYPES; }
  }

  function create(seed, terrain, classifier, densityScale) {
    return new VegetationLayer(seed, terrain, classifier, densityScale);
  }

  return { VegetationLayer, DENSITY, TYPES, create };
})();
