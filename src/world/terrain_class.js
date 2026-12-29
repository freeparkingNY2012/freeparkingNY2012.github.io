// Drive America — terrain classification and materials (task 2.1.3.1).
// Classifies terrain into environment types from elevation and a seeded
// moisture field, and assigns surface material parameters per class.
// Pure; DOM-free. Classification is a pure function of (x, y), so it is
// deterministic and boundary-consistent across chunks.
DA.terrainClass = (function () {
  "use strict";

  const CLASSES = {
    water: { friction: 0.35, roughness: 0.2, color: [0.16, 0.24, 0.38], vegetation: 0.0, speedLimit: null },
    rock: { friction: 0.72, roughness: 0.9, color: [0.42, 0.38, 0.34], vegetation: 0.05, speedLimit: null },
    forest: { friction: 0.68, roughness: 0.7, color: [0.20, 0.30, 0.18], vegetation: 1.0, speedLimit: null },
    meadow: { friction: 0.62, roughness: 0.55, color: [0.34, 0.42, 0.24], vegetation: 0.55, speedLimit: null },
    agriculture: { friction: 0.58, roughness: 0.45, color: [0.45, 0.40, 0.26], vegetation: 0.2, speedLimit: null },
    desert: { friction: 0.52, roughness: 0.6, color: [0.62, 0.54, 0.38], vegetation: 0.05, speedLimit: null },
    urban: { friction: 0.92, roughness: 0.3, color: [0.35, 0.35, 0.37], vegetation: 0.08, speedLimit: null },
  };

  class TerrainClassifier {
    constructor(seed, terrain) {
      this.seed = (seed >>> 0) || 1;
      this.terrain = terrain;
      this._moisture = DA.rng.stream(this.seed, "terrain-moisture");
    }

    // Moisture field in [0, 1]: single-octave value noise on its own named
    // stream, so the full range (and thus all class thresholds) is reachable.
    moistureAt(x, y) {
      if (!this._moistureNoise) {
        this._moistureNoise = DA.terrainNoise.create(DA.rng.hashSeed("moisture:" + this.seed));
      }
      return this._moistureNoise.noise2(x * 0.008, y * 0.008);
    }

    classify(x, y) {
      const elevation = this.terrain ? this.terrain.heightAt(x, y) : DA.terrainNoise.create(this.seed).elevation(x, y);
      const moisture = this.moistureAt(x, y);

      let name;
      const WATER_ELEVATION = 95; // metres: the lowest elevation band
      // Steep ground reads as rock, which is what makes cliffs legible instead
      // of looking like green walls. Grade is in radians (atan of the slope).
      const grade = this.terrain && this.terrain.gradeAt ? this.terrain.gradeAt(x, y) : 0;
      if (elevation < WATER_ELEVATION) {
        name = "water";
      } else if (grade > 0.42 || elevation > 185) {
        name = "rock";
      } else if (moisture < 0.28) {
        name = "desert";
      } else if (moisture > 0.7) {
        name = "forest";
      } else if (elevation < 126 && moisture > 0.34) {
        name = "agriculture";   // low ground near water is farmland
      } else {
        name = "meadow";
      }
      const cls = CLASSES[name];
      return {
        name,
        elevation,
        moisture,
        friction: cls.friction,
        roughness: cls.roughness,
        color: cls.color.slice(),
        vegetation: cls.vegetation,
      };
    }

    // Convenience: material parameters only.
    materialAt(x, y) {
      const c = this.classify(x, y);
      return { friction: c.friction, roughness: c.roughness, color: c.color, name: c.name };
    }
  }

  function create(seed, terrain) {
    return new TerrainClassifier(seed, terrain);
  }

  return { TerrainClassifier, CLASSES, create };
})();
