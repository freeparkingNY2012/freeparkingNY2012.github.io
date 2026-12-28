// Drive America — HUD preset system (task 6.2.1.1).
// Preset definitions, a widget registry, and per-widget visibility
// overrides so presets are not mutually exclusive. Preset selection
// persists through the save system. DOM-free.
DA.ui_presets = (function () {
  "use strict";

  // The widgets a preset can control (mirrors the render HUD widgets
  // plus the diagnostic widgets used by the preset system).
  const WIDGETS = ["speed", "gear", "rpm", "fuel", "time", "route", "timing", "tire",
    "fps", "frameTime", "diagnostics", "coordinates", "seed", "physics", "ai", "logs", "dev"];

  // Preset definitions: which widgets each preset shows by default.
  // Presets are not exclusive: per-widget overrides can add or hide
  // any widget on top of any preset.
  const PRESETS = {
    // Driving: minimal HUD — only essential driving information.
    driving: {
      id: "driving",
      name: "Driving",
      description: "Minimal HUD with essential driving information",
      visible: ["speed", "gear"],
    },
    // Casual: approachable information and aids for relaxed driving.
    casual: {
      id: "casual",
      name: "Casual",
      description: "Approachable information and assists for relaxed driving",
      visible: ["speed", "gear", "fuel", "rpm"],
    },
    // Light Racing: route, timing, and gear information with basic
    // telemetry for relaxed circuit driving.
    "light-racing": {
      id: "light-racing",
      name: "Light Racing",
      description: "Route, timing, and gear information with basic telemetry",
      visible: ["speed", "gear", "route", "timing", "rpm"],
    },
    // Competitive Racing: detailed telemetry, timing, and tire/vehicle
    // information for committed circuit driving.
    "competitive-racing": {
      id: "competitive-racing",
      name: "Competitive Racing",
      description: "Detailed telemetry, timing, and tire/vehicle information",
      visible: ["speed", "gear", "rpm", "fuel", "timing", "route", "tire"],
    },
    racing: {
      id: "racing",
      name: "Racing",
      description: "Focused racing readouts",
      visible: ["speed", "gear", "rpm"],
    },
    // Performance Monitoring: measurable frame diagnostics (FPS, frame
    // time) plus general diagnostics.
    performance: {
      id: "performance",
      name: "Performance Monitoring",
      description: "Measurable frame diagnostics for monitoring performance",
      visible: ["fps", "frameTime", "diagnostics"],
    },
    // Debugging: world and physics state for development.
    debugging: {
      id: "debugging",
      name: "Debugging",
      description: "World, physics, and AI state with developer controls",
      visible: ["coordinates", "seed", "physics", "ai", "logs", "dev"],
    },
    minimal: {
      id: "minimal",
      name: "Minimal",
      description: "Only the speed readout",
      visible: ["speed"],
    },
  };

  const DEFAULTS = {
    defaultPreset: "driving",
  };

  // Create the preset controller.
  // opts: { saveSystem, params, onPresetChange }
  function createPresets(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const saveSystem = (opts && opts.saveSystem) || null;
    const callbacks = {
      onPresetChange: (opts && opts.onPresetChange) || null,
    };

    const state = {
      preset: p.defaultPreset,
      overrides: {},   // widget -> { visible: bool }
      history: [],
    };

    // Resolve the effective visibility for a widget: the user
    // override wins over the preset.
    function isVisible(widget) {
      if (Object.prototype.hasOwnProperty.call(state.overrides, widget)) {
        return state.overrides[widget].visible;
      }
      const preset = PRESETS[state.preset];
      if (!preset) return true;
      return preset.visible.includes(widget);
    }

    // The effective widget set: widgets visible under the current
    // preset plus overrides.
    function effectiveWidgets() {
      return WIDGETS.filter(isVisible);
    }

    function setPreset(id) {
      if (!PRESETS[id]) return false;
      if (state.preset === id) return false;
      state.preset = id;
      state.history.push(id);
      if (callbacks.onPresetChange) callbacks.onPresetChange(id);
      return true;
    }

    // Set a per-widget visibility override.
    function setOverride(widget, visible) {
      if (!WIDGETS.includes(widget)) return false;
      state.overrides[widget] = { visible: !!visible };
      return true;
    }

    // Clear a per-widget override so the preset value applies again.
    function clearOverride(widget) {
      if (!Object.prototype.hasOwnProperty.call(state.overrides, widget)) return false;
      delete state.overrides[widget];
      return true;
    }

    // Reset all overrides (preset values apply everywhere).
    function clearAllOverrides() {
      state.overrides = {};
    }

    // Persist the preset selection and overrides.
    function persist() {
      if (!saveSystem || typeof saveSystem.save !== "function") return false;
      const data = saveSystem.load() || {};
      data.ui = Object.assign({}, data.ui, {
        preset: state.preset,
        overrides: JSON.parse(JSON.stringify(state.overrides)),
      });
      saveSystem.save(data);
      return true;
    }

    // Restore persisted preset selection and overrides.
    function restore() {
      if (!saveSystem || typeof saveSystem.load !== "function") return false;
      const data = saveSystem.load();
      if (!data || !data.ui) return false;
      if (PRESETS[data.ui.preset]) state.preset = data.ui.preset;
      if (data.ui.overrides && typeof data.ui.overrides === "object") {
        state.overrides = {};
        for (const widget of WIDGETS) {
          if (data.ui.overrides[widget] && typeof data.ui.overrides[widget].visible === "boolean") {
            state.overrides[widget] = { visible: data.ui.overrides[widget].visible };
          }
        }
      }
      return true;
    }

    // Build the view model: the preset, its default widgets, and the
    // effective visibility with override annotations.
    function buildView() {
      const preset = PRESETS[state.preset];
      return {
        preset: state.preset,
        widgets: WIDGETS.map((w) => ({
          widget: w,
          presetVisible: preset ? preset.visible.includes(w) : true,
          override: Object.prototype.hasOwnProperty.call(state.overrides, w)
            ? state.overrides[w].visible
            : null,
          visible: isVisible(w),
        })),
      };
    }

    function reset() {
      state.preset = p.defaultPreset;
      state.overrides = {};
      state.history = [];
    }

    return {
      state,
      WIDGETS,
      PRESETS,
      isVisible,
      effectiveWidgets,
      setPreset,
      setOverride,
      clearOverride,
      clearAllOverrides,
      persist,
      restore,
      buildView,
      reset,
    };
  }

  return {
    WIDGETS,
    PRESETS,
    DEFAULTS,
    createPresets,
  };
})();
