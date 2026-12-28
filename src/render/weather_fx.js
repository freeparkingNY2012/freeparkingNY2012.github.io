// Drive America — weather and wetness visual effects (task 3.7.2.1).
// Rain streaks, wetness blending, fog, puddles, and windshield effects,
// driven by the weather state. DOM-free math + shader sources.
DA.renderWeatherFX = (function () {
  "use strict";

  // Weather visual parameters per state.
  // intensity: overall effect strength; fog: distance at which fog is
  // fully opaque; rain: streak density; wet: surface wetness factor.
  const STATE_PARAMS = {
    clear: { intensity: 0, fog: 0, rain: 0, wet: 0, puddle: 0, wind: [0, 0] },
    rain: { intensity: 0.9, fog: 0.55, rain: 1.0, wet: 0.95, puddle: 0.9, wind: [0.6, 0.2] },
    fog: { intensity: 0.95, fog: 1.0, rain: 0.1, wet: 0.3, puddle: 0.2, wind: [0.2, 0.1] },
    snow: { intensity: 0.85, fog: 0.7, rain: 0.0, wet: 0.2, puddle: 0.1, wind: [0.35, 0.15] },
  };

  // Quality tier gating: effects are disabled or reduced on low tiers.
  const TIER_MULTIPLIERS = {
    low: { rain: 0.4, fog: 0.6, wet: 0.5, puddle: 0.4, windshield: 0.4 },
    medium: { rain: 0.7, fog: 0.8, wet: 0.75, puddle: 0.6, windshield: 0.7 },
    high: { rain: 1.0, fog: 1.0, wet: 1.0, puddle: 1.0, windshield: 1.0 },
    ultra: { rain: 1.0, fog: 1.0, wet: 1.0, puddle: 1.0, windshield: 1.0 },
  };

  function paramsFor(state, tier) {
    const base = STATE_PARAMS[state] || STATE_PARAMS.clear;
    const mult = TIER_MULTIPLIERS[tier] || TIER_MULTIPLIERS.high;
    return {
      intensity: base.intensity,
      fog: Math.min(1, base.fog * mult.fog),
      rain: Math.min(1, base.rain * mult.rain),
      wet: Math.min(1, base.wet * mult.wet),
      puddle: Math.min(1, base.puddle * mult.puddle),
      windshield: base.intensity > 0 ? Math.min(1, base.intensity * mult.windshield) : 0,
      wind: base.wind.slice(),
    };
  }

  // Linear fog factor: how much fog obscures at a distance.
  // Returns 0 (no fog) .. 1 (full fog).
  function fogFactor(distance, fogStrength, fogStart) {
    const start = fogStart === undefined ? 40 : fogStart;
    if (fogStrength <= 0) return 0;
    const t = (distance - start) / (fogStrength === 1 ? 600 : 800);
    return Math.max(0, Math.min(1, t));
  }

  // Wetness blend: mix a dry surface color toward a darker wet color.
  function wetBlend(dryColor, wetFactor) {
    const w = Math.max(0, Math.min(1, wetFactor));
    return [
      dryColor[0] * (1 - 0.55 * w),
      dryColor[1] * (1 - 0.55 * w),
      dryColor[2] * (1 - 0.55 * w),
    ];
  }

  // Puddle coverage: probability of puddles from wetness and terrain
  // class (low areas collect water).
  function puddleCoverage(wetFactor, terrainClass) {
    const w = Math.max(0, Math.min(1, wetFactor));
    // Water and wetland terrains collect puddles first.
    const classBonus = terrainClass === "water" ? 1.0
      : terrainClass === "wetland" ? 0.6
      : terrainClass === "urban" ? 0.4
      : 0.2;
    return Math.min(1, w * classBonus);
  }

  // Rain streak count budget for the particle system per tier.
  function rainStreakBudget(tier) {
    const mult = TIER_MULTIPLIERS[tier] || TIER_MULTIPLIERS.high;
    return Math.round(2000 * mult.rain);
  }

  // Windshield droplet/streak density.
  function windshieldDensity(state, tier) {
    const p = paramsFor(state, tier);
    return Math.round(150 * p.windshield);
  }

  // Build the full weather FX state for a frame.
  function buildState(weatherState, tier, distances) {
    const p = paramsFor(weatherState, tier);
    const dist = distances || { horizon: 800, nearby: 200 };
    return {
      state: weatherState,
      tier,
      params: p,
      fog: {
        near: fogFactor(dist.nearby, p.fog),
        far: fogFactor(dist.horizon, p.fog),
      },
      rainStreaks: rainStreakBudget(tier),
      windshield: windshieldDensity(weatherState, tier),
    };
  }

  // Shader hooks for the weather FX passes.
  const WEATHER_SHADER_HOOKS = `
    uniform float uFogStrength;
    uniform float uFogStart;
    uniform vec3 uFogColor;
    uniform float uWetFactor;
    uniform float uPuddleCoverage;
    uniform vec2 uWind;
    uniform float uRainIntensity;
    uniform float uWindshieldIntensity;
  `;

  return {
    STATE_PARAMS, TIER_MULTIPLIERS,
    paramsFor, fogFactor, wetBlend, puddleCoverage,
    rainStreakBudget, windshieldDensity, buildState,
    WEATHER_SHADER_HOOKS,
  };
})();
