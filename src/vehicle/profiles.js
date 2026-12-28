// Drive America — simulation profile system (task 6.3.1.1).
// Arcade/assisted/simulation/hardcore profiles over the one shared
// vehicle simulation model (task 4.2.1.1). Profiles configure assists
// and simulation detail through the vehicle params; no separate
// physics models per profile. DOM-free.
DA.vehicle_profiles = (function () {
  "use strict";

  // Fields a profile may configure, with their types.
  const PROFILE_FIELDS = {
    abs: "boolean",
    tractionControl: "boolean",
    stabilityControl: "boolean",
    steeringAssistance: "number",
    damageSeverity: "number",
    tireTemperature: "boolean",
    tireWear: "boolean",
    mechanicalFailures: "boolean",
  };

  // Profile definitions. Each profile is the same simulation model
  // configured with different assist and detail settings.
  const PROFILES = {
    arcade: {
      id: "arcade",
      name: "Arcade",
      assists: {
        abs: true,
        tractionControl: true,
        stabilityControl: true,
        steeringAssistance: 0.5,
      },
      detail: {
        damageSeverity: 0,
        tireTemperature: false,
        tireWear: false,
        mechanicalFailures: false,
      },
    },
    assisted: {
      id: "assisted",
      name: "Assisted",
      assists: {
        abs: true,
        tractionControl: true,
        stabilityControl: true,
        steeringAssistance: 0.2,
      },
      detail: {
        damageSeverity: 0.5,
        tireTemperature: true,
        tireWear: true,
        mechanicalFailures: false,
      },
    },
    simulation: {
      id: "simulation",
      name: "Simulation",
      assists: {
        abs: true,
        tractionControl: false,
        stabilityControl: false,
        steeringAssistance: 0.0,
      },
      detail: {
        damageSeverity: 0.75,
        tireTemperature: true,
        tireWear: true,
        mechanicalFailures: false,
      },
    },
    hardcore: {
      id: "hardcore",
      name: "Hardcore",
      assists: {
        abs: false,
        tractionControl: false,
        stabilityControl: false,
        steeringAssistance: 0.0,
      },
      detail: {
        damageSeverity: 1.0,
        tireTemperature: true,
        tireWear: true,
        mechanicalFailures: true,
      },
    },
  };

  const DEFAULTS = {
    profile: "assisted",
    paramsKey: "profile",
  };

  // Validate a profile field value.
  function validateField(field, value) {
    if (!Object.prototype.hasOwnProperty.call(PROFILE_FIELDS, field)) {
      return { ok: false, reason: "unknown-field" };
    }
    const type = PROFILE_FIELDS[field];
    if (type === "boolean") {
      if (typeof value !== "boolean") return { ok: false, reason: "not-a-boolean" };
    } else if (type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
        return { ok: false, reason: "not-a-number-in-range" };
      }
    }
    return { ok: true, reason: null };
  }

  // Build the flat assist/detail configuration object for a profile.
  function buildConfig(name) {
    const profile = PROFILES[name];
    if (!profile) return null;
    const out = {
      profile: profile.id,
      abs: profile.assists.abs,
      tractionControl: profile.assists.tractionControl,
      stabilityControl: profile.assists.stabilityControl,
      steeringAssistance: profile.assists.steeringAssistance,
      damageSeverity: profile.detail.damageSeverity,
      tireTemperature: profile.detail.tireTemperature,
      tireWear: profile.detail.tireWear,
      mechanicalFailures: profile.detail.mechanicalFailures,
    };
    // Validate the assembled configuration before handing it out.
    for (const field of Object.keys(PROFILE_FIELDS)) {
      const check = validateField(field, out[field]);
      if (!check.ok) return null;
    }
    return out;
  }

  // Merge a profile's assist/detail settings into vehicle params
  // passed to the shared simulation model. Base params are preserved;
  // only profile fields are written.
  function applyToParams(baseParams, name) {
    const config = buildConfig(name);
    if (!config) return null;
    const params = Object.assign({}, baseParams || {}, { assists: config });
    return params;
  }

  // Create the profile manager: selection state with persistence.
  // opts: { saveSystem, params }
  function createProfileManager(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const saveSystem = (opts && opts.saveSystem) || null;

    const state = {
      profile: p.profile,
      history: [],
    };

    // Select a profile by id. Returns false for unknown profiles.
    function select(name) {
      if (!PROFILES[name]) return false;
      if (state.profile === name) return false;
      state.profile = name;
      state.history.push(name);
      return true;
    }

    function current() {
      return state.profile;
    }

    // The current profile's assist/detail configuration.
    function config() {
      return buildConfig(state.profile);
    }

    // Vehicle params for the current profile over a base param set.
    function paramsForCurrent(baseParams) {
      return applyToParams(baseParams, state.profile);
    }

    function persist() {
      if (!saveSystem || typeof saveSystem.load !== "function" || typeof saveSystem.save !== "function") return false;
      const data = saveSystem.load() || {};
      data.vehicle = Object.assign({}, data.vehicle, { profile: state.profile });
      saveSystem.save(data);
      return true;
    }

    function restore() {
      if (!saveSystem || typeof saveSystem.load !== "function") return false;
      const data = saveSystem.load();
      if (!data || !data.vehicle || !PROFILES[data.vehicle.profile]) return false;
      state.profile = data.vehicle.profile;
      return true;
    }

    function reset() {
      state.profile = p.profile;
      state.history = [];
    }

    return {
      state,
      select,
      current,
      config,
      paramsForCurrent,
      persist,
      restore,
      reset,
    };
  }

  return {
    PROFILE_FIELDS,
    PROFILES,
    DEFAULTS,
    validateField,
    buildConfig,
    applyToParams,
    createProfileManager,
  };
})();
