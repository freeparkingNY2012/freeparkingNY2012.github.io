// Drive America — sun lighting and shadows (task 3.6.1.1).
// Directional sun light, shadow map generation parameters, and cascade
// distance configuration. DOM-free math + shader hooks.
DA.renderLighting = (function () {
  "use strict";

  // Directional light defaults (matches sky sun).
  const SUN_COLOR = [1.0, 0.96, 0.88];
  const SUN_INTENSITY = 1.1;
  const AMBIENT_COLOR = [0.18, 0.20, 0.26];

  // Shadow cascade distance configuration per quality tier.
  const CASCADES = {
    low: { count: 1, distances: [400] },
    medium: { count: 2, distances: [200, 600] },
    high: { count: 3, distances: [150, 450, 900] },
    ultra: { count: 4, distances: [100, 300, 650, 1200] },
  };

  // Build the directional light state from a sun direction and intensity.
  // sunDir: normalized [x, y, z] pointing toward the sun.
  function directionalLight(sunDir, intensity) {
    const d = sunDir.slice();
    const m = Math.hypot(d[0], d[1], d[2]) || 1;
    return {
      direction: [d[0] / m, d[1] / m, d[2] / m],
      color: SUN_COLOR.slice(),
      intensity: intensity === undefined ? SUN_INTENSITY : intensity,
    };
  }

  // Shadow map generation parameters for a cascade at a given distance.
  // Returns the light's orthographic frustum bounds and texture size.
  function shadowCascade(distance, texelSize) {
    const size = distance * 2; // world coverage square
    const tex = Math.max(256, Math.min(4096, Math.round(size / (texelSize || 1))));
    return {
      distance,
      minX: -size / 2, maxX: size / 2,
      minY: -size / 2, maxY: size / 2,
      near: 1,
      far: Math.max(100, distance * 2),
      textureSize: tex,
    };
  }

  // Select the cascade configuration for a quality tier.
  function cascadeForQuality(tier) {
    const key = tier === undefined ? "high" : tier;
    if (!CASCADES[key]) throw new Error("Unknown quality tier: " + key);
    return CASCADES[key];
  }

  // Bias values to combat shadow acne and peter-panning.
  // depthBias: constant offset in shadow-space depth; slopeBias: scaled by
  // surface slope. Combined with the cascade texel size.
  function shadowBias(depthBias, slopeBias, texelSize) {
    const texel = texelSize || 2.0;
    return {
      depth: depthBias === undefined ? -0.0005 : depthBias,
      slope: slopeBias === undefined ? 0.02 : slopeBias,
      // Texel-size scaling for slope bias on steep surfaces.
      slopeScale: texel * 0.5,
    };
  }

  // Sample a shadow value from a projected position. Pure function over a
  // sampled depth array (shadow map raster): returns 1 = lit, 0 = shadowed.
  // depthArray: Uint16Array/Float32Array of depths in [0, 1] (closest first
  // after perspective divide), texW/texH the map size.
  function sampleShadow(depthArray, texW, texH, x, y, compareDepth) {
    // Clamp sample to the map and compare against the stored depth.
    const px = Math.max(0, Math.min(texW - 1, Math.floor(x)));
    const py = Math.max(0, Math.min(texH - 1, Math.floor(y)));
    const idx = py * texW + px;
    if (idx >= depthArray.length) return 0;
    return depthArray[idx] > compareDepth ? 1 : 0;
  }

  // Shader hooks for the directional light + shadow sampling.
  const LIGHT_SHADER_HOOKS = `
    uniform vec3 uLightDir;
    uniform vec3 uLightColor;
    uniform float uLightIntensity;
    uniform vec3 uAmbientColor;
    uniform sampler2D uShadowMap;
    uniform mat4 uLightViewProjection;
    uniform vec2 uShadowTexel;
    uniform vec2 uShadowBias;
  `;

  return {
    SUN_COLOR, SUN_INTENSITY, AMBIENT_COLOR, CASCADES,
    directionalLight, shadowCascade, cascadeForQuality, shadowBias,
    sampleShadow, LIGHT_SHADER_HOOKS,
  };
})();
