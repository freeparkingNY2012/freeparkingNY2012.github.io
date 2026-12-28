// Drive America — buildings and district variation (task 2.4.3.1).
// Generates settlement zones, district zoning, and building footprints.
// Pure; DOM-free. Buildings avoid road corridors.
DA.districts = (function () {
  "use strict";

  const ZONING = ["residential", "commercial", "industrial"];

  class DistrictLayer {
    constructor(seed, terrain, classifier) {
      this.seed = (seed >>> 0) || 1;
      this.terrain = terrain;
      this.classifier = classifier;
      this._cityNoise = DA.terrainNoise.create(DA.rng.hashSeed("city:" + this.seed));
      this._zoneNoise = DA.terrainNoise.create(DA.rng.hashSeed("zone:" + this.seed));
    }

    // City-center field in [0, 1]: very low frequency, high amplitude.
    cityField(x, y) {
      return this._cityNoise.fractal(x, y, 3, 0.6, 2.0, 0.0006);
    }

    isUrban(x, y, threshold) {
      return this.cityField(x, y) > (threshold === undefined ? 0.62 : threshold);
    }

    zoningAt(x, y) {
      const z = this._zoneNoise.noise2(x * 0.004, y * 0.004);
      return ZONING[Math.floor(z * ZONING.length) % ZONING.length];
    }

    // Generate building footprints for a chunk. roadCheck(x, y) -> bool.
    generateChunk(cx, cy, chunkSize, roadCheck) {
      const size = chunkSize || 64;
      const rng = DA.rng.stream(this.seed, "districts:" + cx + "," + cy);
      const x0 = cx * size, y0 = cy * size;
      const buildings = [];
      const cell = 10; // footprint grid cell
      const nx = Math.ceil(size / cell), ny = Math.ceil(size / cell);
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          const cx0 = x0 + i * cell, cy0 = y0 + j * cell;
          if (!this.isUrban(cx0, cy0)) continue;
          const z = this.zoningAt(cx0, cy0);
          const w = 4 + rng.nextFloat() * 5;
          const d = 4 + rng.nextFloat() * 5;
          const x = cx0 + rng.nextFloat() * (cell - w);
          const y = cy0 + rng.nextFloat() * (cell - d);
          // Keep buildings off road corridors.
          if (roadCheck && roadCheck(x, y) || roadCheck && roadCheck(x + w, y) ||
              roadCheck && roadCheck(x, y + d) || roadCheck && roadCheck(x + w, y + d)) {
            continue;
          }
          // Residential buildings are lower; commercial/industrial taller.
          const height = z === "residential" ? 3 + rng.nextFloat() * 5
            : z === "commercial" ? 8 + rng.nextFloat() * 20
            : 5 + rng.nextFloat() * 12;
          buildings.push({
            x, y, width: w, depth: d, height,
            type: z,
            district: "urban",
            rotation: rng.nextFloat() * Math.PI * 2,
          });
        }
      }
      return buildings;
    }

    static get ZONING() { return ZONING; }
  }

  function create(seed, terrain, classifier) {
    return new DistrictLayer(seed, terrain, classifier);
  }

  return { DistrictLayer, ZONING, create };
})();
