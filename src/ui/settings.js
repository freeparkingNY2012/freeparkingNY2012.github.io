// Drive America — settings screen (task 6.1.7.1).
// Graphics, controls, simulation-depth, and audio settings bound to
// the configuration system (task 1.4.3.1) with persistence (1.4.4.1).
// Values are validated before applying; invalid values are rejected.
// DOM access is injected.
DA.ui_settings = (function () {
  "use strict";

  // Setting definitions per section: key, type, and validation.
  const SCHEMA = {
    graphics: {
      tier: { type: "enum", values: ["low", "medium", "high"], section: "graphics" },
      renderScale: { type: "number", min: 0.3, max: 2.0, section: "graphics" },
      shadows: { type: "bool", section: "graphics" },
      shadowDistance: { type: "number", min: 0, max: 500, section: "graphics" },
      reflections: { type: "enum", values: ["off", "basic", "high"], section: "graphics" },
      lighting: { type: "enum", values: ["basic", "dynamic"], section: "graphics" },
      ambientOcclusion: { type: "bool", section: "graphics" },
      volumetrics: { type: "bool", section: "graphics" },
      particleDensity: { type: "number", min: 0, max: 2, section: "graphics" },
      vegetationDensity: { type: "number", min: 0, max: 2, section: "graphics" },
      geometryLOD: { type: "number", min: 0.25, max: 3, section: "graphics" },
      postfx: { type: "bool", section: "graphics" },
      antialiasing: { type: "enum", values: ["off", "fxaa", "taa"], section: "graphics" },
    },
    controls: {
      deadzone: { type: "number", min: 0, max: 0.5, section: "input" },
      steeringSensitivity: { type: "number", min: 0.2, max: 3, section: "input" },
      invertY: { type: "bool", section: "input" },
    },
    simulation: {
      profile: { type: "enum", values: ["arcade", "assisted", "simulation", "hardcore"], section: "simulation" },
      abs: { type: "bool", section: "simulation" },
      tractionControl: { type: "bool", section: "simulation" },
      stabilityControl: { type: "bool", section: "simulation" },
      steeringAssistance: { type: "number", min: 0, max: 1, section: "simulation" },
      transmission: { type: "enum", values: ["automatic", "manual"], section: "simulation" },
      damageSeverity: { type: "number", min: 0, max: 1, section: "simulation" },
      tireTemperature: { type: "bool", section: "simulation" },
      tireWear: { type: "bool", section: "simulation" },
      mechanicalFailures: { type: "bool", section: "simulation" },
      weatherInfluence: { type: "bool", section: "simulation" },
      fuelManagement: { type: "bool", section: "simulation" },
    },
    audio: {
      masterVolume: { type: "number", min: 0, max: 1, section: "audio" },
      musicVolume: { type: "number", min: 0, max: 1, section: "audio" },
      sfxVolume: { type: "number", min: 0, max: 1, section: "audio" },
      muted: { type: "bool", section: "audio" },
    },
  };

  // Validate a value against a schema entry. Returns { ok, value, reason }.
  function validate(entry, value) {
    if (!entry) return { ok: false, value: undefined, reason: "unknown-setting" };
    if (entry.type === "bool") {
      if (typeof value === "boolean") return { ok: true, value, reason: null };
      return { ok: false, value: undefined, reason: "not-a-boolean" };
    }
    if (entry.type === "number") {
      if (typeof value !== "number" || !isFinite(value)) {
        return { ok: false, value: undefined, reason: "not-a-number" };
      }
      if (entry.min != null && value < entry.min) {
        return { ok: false, value: undefined, reason: "below-min" };
      }
      if (entry.max != null && value > entry.max) {
        return { ok: false, value: undefined, reason: "above-max" };
      }
      return { ok: true, value, reason: null };
    }
    if (entry.type === "enum") {
      if (typeof value === "string" && entry.values.includes(value)) {
        return { ok: true, value, reason: null };
      }
      return { ok: false, value: undefined, reason: "not-an-option" };
    }
    return { ok: false, value: undefined, reason: "unknown-type" };
  }

  // Create the settings controller.
  // opts: { config (DA.config Config), saveSystem, params,
  //         onChange, onProfileChange, onTierChange }
  function createSettings(opts) {
    const config = (opts && opts.config) || null;
    if (!config) throw new Error("createSettings requires config (DA.config Config)");
    const saveSystem = (opts && opts.saveSystem) || null;
    const callbacks = {
      onChange: (opts && opts.onChange) || null,
      onProfileChange: (opts && opts.onProfileChange) || null,
      onTierChange: (opts && opts.onTierChange) || null,
    };

    const state = {
      visible: false,
      history: [],       // persisted overrides snapshots
      lastSaved: null,
    };

    // Read a setting through the config.
    function read(section, key) {
      return config.get(section, key);
    }

    // Apply a validated setting. Returns { ok, reason }.
    function apply(section, key, value) {
      const sectionName = SCHEMA[section] && SCHEMA[section][key]
        ? SCHEMA[section][key].section
        : section;
      const entry = (SCHEMA[section] && SCHEMA[section][key]) || null;
      const result = validate(entry, value);
      if (!result.ok) return { ok: false, reason: result.reason };
      // Tier/profile changes go through the profile/tier machinery.
      if (section === "graphics" && key === "tier") {
        config.applyTier(value);
        if (callbacks.onTierChange) callbacks.onTierChange(value);
      } else if (section === "simulation" && key === "profile") {
        config.applyProfile(value);
        if (callbacks.onProfileChange) callbacks.onProfileChange(value);
      } else {
        config.set(sectionName, key, value);
      }
      if (callbacks.onChange) callbacks.onChange(section, key, value);
      return { ok: true, reason: null };
    }

    // Set a setting by its UI section/key path with validation.
    function set(section, key, value) {
      return apply(section, key, value);
    }

    // Persist the current config as overrides through the save system.
    function persist() {
      if (!saveSystem || typeof saveSystem.save !== "function") return false;
      const data = saveSystem.load() || {};
      data.settings = config.snapshot();
      saveSystem.save(data);
      state.lastSaved = JSON.parse(JSON.stringify(config.snapshot()));
      state.history.push(state.lastSaved);
      if (state.history.length > 8) state.history.shift();
      return true;
    }

    // Restore persisted settings into the config.
    function restore() {
      if (!saveSystem || typeof saveSystem.load !== "function") return false;
      const data = saveSystem.load();
      if (!data || !data.settings) return false;
      try {
        config.applyOverrides(data.settings);
        state.lastSaved = JSON.parse(JSON.stringify(config.snapshot()));
        return true;
      } catch (e) {
        return false;
      }
    }

    // Enumerate the settings view model: sections with definitions and
    // current values.
    function buildView() {
      const view = [];
      for (const section of Object.keys(SCHEMA)) {
        const entries = [];
        for (const [key, entry] of Object.entries(SCHEMA[section])) {
          entries.push({
            key,
            type: entry.type,
            value: read(entry.section, key),
            ...(entry.values ? { options: entry.values } : {}),
            ...(entry.min != null || entry.max != null ? { min: entry.min, max: entry.max } : {}),
          });
        }
        view.push({ section, entries });
      }
      return view;
    }

    // Keyboard navigation: move between rows, Enter toggles booleans
    // and cycles enums, arrows change numbers.
    function handleKey(key, now) {
      if (!state.visible) return null;
      // The row index is tracked by the caller via state.focusedRow.
      const row = state.focusedRow || 0;
      const flat = flattenRows();
      if (key === "ArrowUp" || key === "w" || key === "W") {
        state.focusedRow = Math.max(0, row - 1);
        return state.focusedRow;
      }
      if (key === "ArrowDown" || key === "s" || key === "S") {
        state.focusedRow = Math.min(flat.length - 1, row + 1);
        return state.focusedRow;
      }
      if (key === "Enter") {
        const target = flat[state.focusedRow];
        if (!target) return null;
        return cycleValue(target);
      }
      return null;
    }

    function flattenRows() {
      const rows = [];
      for (const section of Object.keys(SCHEMA)) {
        for (const [key, entry] of Object.entries(SCHEMA[section])) {
          rows.push({ section, key, entry });
        }
      }
      return rows;
    }

    // Cycle a row's value: booleans toggle, enums advance, numbers
    // step by a sensible quantum.
    function cycleValue(row) {
      const current = read(row.entry.section, row.key);
      if (row.entry.type === "bool") {
        return set(row.section, row.key, !current);
      }
      if (row.entry.type === "enum") {
        const idx = row.entry.values.indexOf(current);
        const next = row.entry.values[(idx + 1) % row.entry.values.length];
        return set(row.section, row.key, next);
      }
      if (row.entry.type === "number") {
        const step = current >= 1 ? 0.1 : 0.05;
        const next = Math.round((current + step) * 100) / 100;
        return set(row.section, row.key, next);
      }
      return { ok: false, reason: "cannot-cycle" };
    }

    function setVisible(visible) {
      state.visible = !!visible;
      if (state.visible && state.focusedRow == null) state.focusedRow = 0;
    }

    function reset() {
      state.focusedRow = 0;
      state.history = [];
      state.lastSaved = null;
    }

    return {
      state,
      callbacks,
      SCHEMA,
      validate,
      read,
      apply,
      set,
      persist,
      restore,
      buildView,
      handleKey,
      cycleValue,
      setVisible,
      reset,
    };
  }

  return {
    SCHEMA,
    validate,
    createSettings,
  };
})();
