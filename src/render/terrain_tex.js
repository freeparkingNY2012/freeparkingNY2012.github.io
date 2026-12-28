// Drive America — terrain texturing and material blending (task 3.3.2.1).
// Procedural terrain material parameters derived from terrain class data,
// with blending between adjacent classes and detail masks.
// DOM-free parameters + shader hooks; no external textures.
DA.renderTerrainTex = (function () {
  "use strict";

  // Material parameters per terrain class (from terrain_class.js material
  // params plus per-class texture tiling/detail).
  const MATERIALS = {
    water: {
      baseColor: [0.10, 0.25, 0.45],
      specular: 0.8,
      shininess: 90,
      tiling: 8.0,
      detailScale: 0.5,
      roughness: 0.15,
    },
    rock: {
      baseColor: [0.38, 0.33, 0.30],
      specular: 0.1,
      shininess: 20,
      tiling: 6.0,
      detailScale: 4.0,
      roughness: 0.9,
    },
    grass: {
      baseColor: [0.22, 0.42, 0.18],
      specular: 0.1,
      shininess: 25,
      tiling: 10.0,
      detailScale: 6.0,
      roughness: 0.85,
    },
    forest: {
      baseColor: [0.14, 0.28, 0.12],
      specular: 0.1,
      shininess: 25,
      tiling: 12.0,
      detailScale: 8.0,
      roughness: 0.9,
    },
    desert: {
      baseColor: [0.72, 0.62, 0.42],
      specular: 0.15,
      shininess: 30,
      tiling: 9.0,
      detailScale: 5.0,
      roughness: 0.95,
    },
    wetland: {
      baseColor: [0.28, 0.32, 0.22],
      specular: 0.2,
      shininess: 35,
      tiling: 7.0,
      detailScale: 3.0,
      roughness: 0.7,
    },
    urban: {
      baseColor: [0.42, 0.40, 0.38],
      specular: 0.3,
      shininess: 50,
      tiling: 5.0,
      detailScale: 2.0,
      roughness: 0.6,
    },
  };

  // Shader hooks: uniform declarations used by the terrain material shader.
  const MATERIAL_SHADER_HOOKS = `
    uniform vec3 uBaseColor;
    uniform float uSpecular;
    uniform float uShininess;
    uniform float uTiling;
    uniform float uDetailScale;
    uniform float uRoughness;
    uniform vec2 uDetailUV;
  `;

  // Linear interpolation between two material parameter sets.
  function blendMaterials(a, b, t) {
    const keys = Object.keys(MATERIALS[a] || {});
    const out = {};
    for (const k of keys) {
      const va = MATERIALS[a][k];
      const vb = (MATERIALS[b] || {})[k];
      if (Array.isArray(va) && Array.isArray(vb)) {
        out[k] = va.map((x, i) => x * (1 - t) + vb[i] * t);
      } else {
        out[k] = va * (1 - t) + vb * t;
      }
    }
    return out;
  }

  // Detail mask: high-frequency perturbation factor per class.
  function detailMask(classKey, position, rng) {
    const seed = Math.floor(position[0] * 0.5 + position[2] * 0.5);
    const h = rng ? rng.stream(seed, "detail:" + classKey).nextFloat()
      : (Math.sin(seed * 12.9898) * 43758.5453) % 1;
    return 0.5 + 0.5 * Math.abs(h);
  }

  // Compute per-vertex material parameters for a vertex at world position,
  // blending between the vertex's class and a neighbor class at rate t.
  function materialFor(classKey, neighborClass, blend, position, rng) {
    const base = MATERIALS[classKey] || MATERIALS.grass;
    if (!neighborClass || blend <= 0) {
      const out = Object.assign({}, base);
      if (rng) out.detail = detailMask(classKey, position, rng);
      return out;
    }
    const blended = blendMaterials(classKey, neighborClass, blend);
    const out = Object.assign({}, blended);
    if (rng) out.detail = detailMask(classKey, position, rng);
    return out;
  }

  function getMaterial(classKey) {
    const m = MATERIALS[classKey];
    if (!m) throw new Error("Unknown terrain class: " + classKey);
    return Object.assign({}, m);
  }

  return { MATERIALS, blendMaterials, detailMask, materialFor, getMaterial, MATERIAL_SHADER_HOOKS };
})();
