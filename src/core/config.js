// Drive America — layered configuration system. Pure; DOM-free (storage injected).
// Layers: built-in defaults <- user overrides <- profile overlay <- tier overlay.
DA.config = (function () {
  "use strict";

  const DEFAULTS = {
    graphics: {
      tier: "medium",
      renderScale: 1.0,
      shadows: true,
      shadowDistance: 120,
      reflections: "basic",
      lighting: "dynamic",
      ambientOcclusion: true,
      volumetrics: false,
      particleDensity: 1.0,
      vegetationDensity: 1.0,
      geometryLOD: 1.0,
      postfx: true,
      antialiasing: "fxaa",
    },
    traffic: {
      density: 0.5,
      policeDensity: 0.2,
    },
    simulation: {
      profile: "assisted",
      abs: true,
      tractionControl: true,
      stabilityControl: true,
      steeringAssistance: 0.2,
      transmission: "automatic",
      damageSeverity: 0.5,
      tireTemperature: true,
      tireWear: true,
      mechanicalFailures: false,
      weatherInfluence: true,
      fuelManagement: false,
    },
    audio: {
      masterVolume: 0.8,
      musicVolume: 0.6,
      sfxVolume: 0.9,
      muted: false,
    },
    input: {
      deadzone: 0.12,
      steeringSensitivity: 1.0,
      invertY: false,
    },
    world: {
      seed: 0,
      chunkRadius: 3,
    },
    benchmark: {
      targetFps: 60,
      qualityPreference: "balanced",
    },
  };

  // Simulation-depth profiles configure assists/detail over ONE vehicle model.
  const PROFILES = {
    arcade: {
      abs: true, tractionControl: true, stabilityControl: true,
      steeringAssistance: 0.5, damageSeverity: 0,
      tireTemperature: false, tireWear: false, mechanicalFailures: false,
    },
    assisted: {
      abs: true, tractionControl: true, stabilityControl: true,
      steeringAssistance: 0.2, damageSeverity: 0.5,
      tireTemperature: true, tireWear: true, mechanicalFailures: false,
    },
    simulation: {
      abs: true, tractionControl: false, stabilityControl: false,
      steeringAssistance: 0.0, damageSeverity: 0.75,
      tireTemperature: true, tireWear: true, mechanicalFailures: false,
    },
    hardcore: {
      abs: false, tractionControl: false, stabilityControl: false,
      steeringAssistance: 0.0, damageSeverity: 1.0,
      tireTemperature: true, tireWear: true, mechanicalFailures: true,
    },
  };

  // Quality tiers across the adaptation axes (SPEC §14).
  // Task 7.2.2.1: each tier sets every axis consistently —
  // resolution/render scale, shadows, reflections, lighting, AO,
  // volumetrics, particles, vegetation, LOD, traffic, fidelity,
  // and postfx.
  const TIER_AXES = [
    "renderScale", "shadows", "shadowDistance", "reflections", "lighting",
    "ambientOcclusion", "volumetrics", "particleDensity", "vegetationDensity",
    "geometryLOD", "trafficDensityScale", "fidelity", "postfx",
  ];

  const TIER_AXIS_VALUES = {
    reflections: ["off", "basic", "high"],
    lighting: ["basic", "dynamic"],
    fidelity: ["basic", "standard", "ultra"],
  };

  const TIERS = {
    low: { renderScale: 0.6, shadows: false, shadowDistance: 40, reflections: "off", lighting: "basic", ambientOcclusion: false, volumetrics: false, particleDensity: 0.4, vegetationDensity: 0.4, geometryLOD: 2.0, trafficDensityScale: 0.5, fidelity: "basic", postfx: false },
    medium: { renderScale: 1.0, shadows: true, shadowDistance: 120, reflections: "basic", lighting: "dynamic", ambientOcclusion: true, volumetrics: false, particleDensity: 1.0, vegetationDensity: 1.0, geometryLOD: 1.0, trafficDensityScale: 1.0, fidelity: "standard", postfx: true },
    high: { renderScale: 1.4, shadows: true, shadowDistance: 250, reflections: "high", lighting: "dynamic", ambientOcclusion: true, volumetrics: true, particleDensity: 1.5, vegetationDensity: 1.5, geometryLOD: 0.5, trafficDensityScale: 1.5, fidelity: "ultra", postfx: true },
  };

  // Validate a tier definition: every required axis present with a
  // well-formed value, and no inconsistent combination (e.g. postfx
  // or volumetrics without dynamic lighting, shadows without a
  // shadow distance). Returns { ok, reason }.
  function validateTier(tier, name) {
    if (!isPlainObject(tier)) return { ok: false, reason: "not-an-object" };
    for (const axis of TIER_AXES) {
      if (!(axis in tier)) return { ok: false, reason: "missing-axis:" + axis };
    }
    if (!Number.isFinite(tier.renderScale) || tier.renderScale <= 0) {
      return { ok: false, reason: "bad-renderScale" };
    }
    if (typeof tier.shadows !== "boolean") return { ok: false, reason: "bad-shadows" };
    if (!Number.isFinite(tier.shadowDistance) || tier.shadowDistance <= 0) {
      return { ok: false, reason: "bad-shadowDistance" };
    }
    for (const [axis, allowed] of Object.entries(TIER_AXIS_VALUES)) {
      if (!allowed.includes(tier[axis])) {
        return { ok: false, reason: "bad-" + axis };
      }
    }
    if (typeof tier.ambientOcclusion !== "boolean") return { ok: false, reason: "bad-ambientOcclusion" };
    if (typeof tier.volumetrics !== "boolean") return { ok: false, reason: "bad-volumetrics" };
    if (typeof tier.postfx !== "boolean") return { ok: false, reason: "bad-postfx" };
    for (const axis of ["particleDensity", "vegetationDensity"]) {
      if (!Number.isFinite(tier[axis]) || tier[axis] < 0) {
        return { ok: false, reason: "bad-" + axis };
      }
    }
    if (!Number.isFinite(tier.geometryLOD) || tier.geometryLOD <= 0) {
      return { ok: false, reason: "bad-geometryLOD" };
    }
    if (!Number.isFinite(tier.trafficDensityScale) || tier.trafficDensityScale <= 0) {
      return { ok: false, reason: "bad-trafficDensityScale" };
    }
    // Cross-axis consistency: invalid combinations are rejected.
    if (tier.shadows && tier.shadowDistance <= 0) {
      return { ok: false, reason: "shadows-without-distance" };
    }
    if ((tier.postfx || tier.volumetrics) && tier.lighting !== "dynamic") {
      return { ok: false, reason: "postfx-requires-dynamic-lighting" };
    }
    if (tier.ambientOcclusion && tier.lighting === "basic") {
      return { ok: false, reason: "ao-requires-dynamic-lighting" };
    }
    return { ok: true, reason: null };
  }

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function deepMerge(base, override) {
    // Deep-clone the base so merged results never share references with the
    // defaults (mutating a section must never corrupt DEFAULTS).
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    for (const key of Object.keys(out)) {
      if (isPlainObject(out[key])) out[key] = deepMerge(out[key], undefined);
    }
    if (!isPlainObject(override)) return out;
    for (const key of Object.keys(override)) {
      if (isPlainObject(out[key]) && isPlainObject(override[key])) {
        out[key] = deepMerge(out[key], override[key]);
      } else {
        out[key] = override[key];
      }
    }
    return out;
  }

  class Config {
    constructor() {
      this._data = deepMerge(DEFAULTS, {});
    }

    // Apply a saved overrides object (validated: unknown top-level keys rejected).
    applyOverrides(overrides) {
      if (!isPlainObject(overrides)) return;
      for (const key of Object.keys(overrides)) {
        if (!(key in DEFAULTS)) {
          throw new Error("config: unknown section '" + key + "'");
        }
      }
      this._data = deepMerge(this._data, overrides);
    }

    applyProfile(name) {
      const profile = PROFILES[name];
      if (!profile) throw new Error("config: unknown simulation profile '" + name + "'");
      this._data.simulation.profile = name;
      this._data.simulation = deepMerge(this._data.simulation, profile);
    }

    applyTier(name) {
      const tier = TIERS[name];
      if (!tier) throw new Error("config: unknown quality tier '" + name + "'");
      const check = validateTier(tier, name);
      if (!check.ok) {
        throw new Error("config: invalid quality tier '" + name + "' (" + check.reason + ")");
      }
      this._data.graphics.tier = name;
      this._data.graphics = deepMerge(this._data.graphics, tier);
      if (tier.trafficDensityScale !== undefined) {
        this._data.traffic.density = DEFAULTS.traffic.density * tier.trafficDensityScale;
      }
    }

    set(section, key, value) {
      if (!(section in this._data)) throw new Error("config: unknown section '" + section + "'");
      if (!(key in this._data[section])) throw new Error("config: unknown key '" + section + "." + key + "'");
      this._data[section][key] = value;
    }

    get(section, key) {
      if (section in this._data && key in this._data[section]) {
        return this._data[section][key];
      }
      return undefined;
    }

    section(name) {
      if (!(name in this._data)) throw new Error("config: unknown section '" + name + "'");
      return this._data[name];
    }

    snapshot() {
      return JSON.parse(JSON.stringify(this._data));
    }

    static get DEFAULTS() { return DEFAULTS; }
    static get PROFILES() { return PROFILES; }
    static get TIERS() { return TIERS; }
    static deepMerge(a, b) { return deepMerge(a, b); }
  }

  return { Config, DEFAULTS, PROFILES, TIERS, TIER_AXES, TIER_AXIS_VALUES, validateTier };
})();
