// Drive America — assists configuration (task 6.3.2.1).
// Individual assist and realism toggles wired to the simulation:
// ABS, traction control, stability control, steering assistance,
// damage severity, tire temperature/wear, mechanical failures,
// weather influence, and fuel/energy management. Toggles configure
// the existing systems — no new physics models. DOM-free.
DA.vehicle_assists = (function () {
  "use strict";

  // Registry of assist settings with their types, defaults, and
  // numeric ranges where applicable.
  const ASSISTS = {
    abs: { type: "boolean", default: true },
    tractionControl: { type: "boolean", default: true },
    stabilityControl: { type: "boolean", default: true },
    steeringAssistance: { type: "number", default: 0.2, min: 0, max: 1 },
    damageSeverity: { type: "number", default: 0.5, min: 0, max: 1 },
    tireTemperature: { type: "boolean", default: true },
    tireWear: { type: "boolean", default: true },
    mechanicalFailures: { type: "boolean", default: false },
    weatherInfluence: { type: "boolean", default: true },
    fuelManagement: { type: "boolean", default: true },
  };

  const DEFAULTS = {
    // Default settings applied when no configuration is supplied.
    settings: null,
  };

  // Validate a single assist value against its registry entry.
  function validate(key, value) {
    const assist = ASSISTS[key];
    if (!assist) return { ok: false, reason: "unknown-assist" };
    if (assist.type === "boolean") {
      if (typeof value !== "boolean") return { ok: false, reason: "not-a-boolean" };
    } else if (assist.type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value) ||
          value < assist.min || value > assist.max) {
        return { ok: false, reason: "not-a-number-in-range" };
      }
    }
    return { ok: true, reason: null };
  }

  // Create an assist configuration bound to the simulation.
  // opts: { config, saveSystem }
  // config: an assists config object (e.g. from a profile, task
  // 6.3.1.1) used as the initial settings.
  function createAssists(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const saveSystem = (opts && opts.saveSystem) || null;
    const initial = (opts && opts.config) || p.settings || null;

    const state = {
      settings: {},
      history: [],
    };

    // Seed settings from the initial config or the registry defaults.
    for (const key of Object.keys(ASSISTS)) {
      if (initial && initial[key] !== undefined) {
        state.settings[key] = initial[key];
      } else {
        state.settings[key] = ASSISTS[key].default;
      }
    }

    // Read a setting.
    function get(key) {
      return state.settings[key];
    }

    // All settings as a plain object (the assists block handed to
    // the simulation via vehicle params).
    function params() {
      const out = {};
      for (const key of Object.keys(ASSISTS)) {
        out[key] = state.settings[key];
      }
      return out;
    }

    // Is a boolean assist enabled?
    function isEnabled(key) {
      const assist = ASSISTS[key];
      if (!assist || assist.type !== "boolean") return null;
      return state.settings[key] === true;
    }

    // Set a single assist. Returns { ok, reason }.
    function set(key, value) {
      const check = validate(key, value);
      if (!check.ok) return check;
      state.settings[key] = value;
      state.history.push([key, value]);
      return { ok: true, reason: null };
    }

    // Toggle a boolean assist. Returns { ok, reason }.
    function toggle(key) {
      const assist = ASSISTS[key];
      if (!assist) return { ok: false, reason: "unknown-assist" };
      if (assist.type !== "boolean") return { ok: false, reason: "not-a-boolean" };
      return set(key, !state.settings[key]);
    }

    // Behavior gates: disabled assists must not affect the model.
    // Each gate returns whether the assist's behavior is active.
    const gates = {
      abs: () => isEnabled("abs") === true,
      tractionControl: () => isEnabled("tractionControl") === true,
      stabilityControl: () => isEnabled("stabilityControl") === true,
      damage: () => state.settings.damageSeverity > 0,
      tireTemperature: () => isEnabled("tireTemperature") === true,
      tireWear: () => isEnabled("tireWear") === true,
      mechanicalFailures: () => isEnabled("mechanicalFailures") === true,
      weatherInfluence: () => isEnabled("weatherInfluence") === true,
      fuelManagement: () => isEnabled("fuelManagement") === true,
    };

    // Resolve the steering assistance coefficient (0 when off).
    function steeringCoefficient() {
      return state.settings.steeringAssistance;
    }

    function persist() {
      if (!saveSystem || typeof saveSystem.load !== "function" || typeof saveSystem.save !== "function") return false;
      const data = saveSystem.load() || {};
      data.assists = Object.assign({}, data.assists, params());
      saveSystem.save(data);
      return true;
    }

    function restore() {
      if (!saveSystem || typeof saveSystem.load !== "function") return false;
      const data = saveSystem.load();
      if (!data || !data.assists || typeof data.assists !== "object") return false;
      for (const key of Object.keys(ASSISTS)) {
        if (data.assists[key] !== undefined) {
          const check = validate(key, data.assists[key]);
          if (check.ok) state.settings[key] = data.assists[key];
        }
      }
      return true;
    }

    function reset() {
      for (const key of Object.keys(ASSISTS)) {
        state.settings[key] = ASSISTS[key].default;
      }
      state.history = [];
    }

    return {
      state,
      ASSISTS,
      get,
      params,
      isEnabled,
      set,
      toggle,
      gates,
      steeringCoefficient,
      persist,
      restore,
      reset,
    };
  }

  return {
    ASSISTS,
    DEFAULTS,
    validate,
    createAssists,
  };
})();
