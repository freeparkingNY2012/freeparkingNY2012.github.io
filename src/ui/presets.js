// DRIVE AMERICA — ui/presets.js
// Preset system and widget mixing (SPEC §6.2.1.1, issue #308).
// Preset definitions, a widget registry, and per-widget visibility overrides
// so presets are not mutually exclusive. DOM-free; persistence goes through a
// mockable storage backend.
//
// Visibility resolution (per widget):
//   override[widget]  if set (non-null)        -> wins over any preset
//   else activePreset[widget] if defined      -> the preset's assignment
//   else widget.defaultVisible                 -> the widget's own default
//
// This lets a preset switch widget visibility while an individual widget
// override can force any preset's assignment, so presets mix freely.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.presets = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PERSIST_KEY = 'da.presets';

  // Create a preset system. options = { storage } where storage is a
  // getItem/setItem backend (defaults to a provided object or localStorage).
  function createPresetSystem(options) {
    options = options || {};

    const widgets = new Map();   // id -> { id, label, defaultVisible }
    const presets = new Map();   // id -> { id, name, widgets: {id: bool} }
    const overrides = new Map(); // id -> bool (null clears)
    let activePreset = null;

    function storage() {
      if (options.storage) return options.storage;
      if (typeof localStorage !== 'undefined') return localStorage;
      return null;
    }

    // Register a widget. def = { label, defaultVisible }.
    function registerWidget(id, def) {
      if (id == null) throw new Error('widget id required');
      def = def || {};
      widgets.set(id, {
        id: id,
        label: def.label != null ? def.label : id,
        defaultVisible: def.defaultVisible !== false,
      });
      return widgets.get(id);
    }

    // Register a preset. def = { name, widgets: { widgetId: bool } }.
    function registerPreset(id, def) {
      if (id == null) throw new Error('preset id required');
      def = def || {};
      const wm = {};
      for (const k of Object.keys(def.widgets || {})) {
        if (!widgets.has(k)) throw new Error('preset ' + id + ' references unknown widget ' + k);
        wm[k] = !!def.widgets[k];
      }
      presets.set(id, { id: id, name: def.name != null ? def.name : id, widgets: wm });
      return presets.get(id);
    }

    // Resolve the full visibility map for the current state.
    function getVisibility() {
      const out = {};
      for (const w of widgets.values()) {
        if (overrides.has(w.id) && overrides.get(w.id) !== null) {
          out[w.id] = !!overrides.get(w.id);
        } else if (activePreset && presets.has(activePreset) && presets.get(activePreset).widgets.hasOwnProperty(w.id)) {
          out[w.id] = !!presets.get(activePreset).widgets[w.id];
        } else {
          out[w.id] = w.defaultVisible;
        }
      }
      return out;
    }

    // Select an active preset (switches widget visibility per the preset,
    // modulo overrides). Returns the resolved visibility map.
    function selectPreset(id) {
      if (id != null && !presets.has(id)) throw new Error('unknown preset: ' + id);
      activePreset = id;
      return getVisibility();
    }

    function getActivePreset() { return activePreset; }

    // Override a widget's visibility for the current preset (wins over preset).
    // Pass null to clear the override (fall back to preset/default).
    function setWidgetOverride(id, visible) {
      if (!widgets.has(id)) throw new Error('unknown widget: ' + id);
      overrides.set(id, visible === null || visible === undefined ? null : !!visible);
      return getVisibility();
    }

    function clearWidgetOverride(id) {
      if (!widgets.has(id)) throw new Error('unknown widget: ' + id);
      overrides.delete(id);
      return getVisibility();
    }

    function getOverrides() {
      const out = {};
      for (const [k, v] of overrides) if (v !== null) out[k] = v;
      return out;
    }

    function getPresetVisibility(id) {
      const p = presets.get(id);
      if (!p) throw new Error('unknown preset: ' + id);
      return Object.assign({}, p.widgets);
    }

    // Persist the active preset + overrides. Returns true on success.
    function save() {
      const st = storage();
      if (!st) return false;
      try {
        st.setItem(PERSIST_KEY, JSON.stringify({ activePreset: activePreset, overrides: getOverrides() }));
        return true;
      } catch (e) { return false; }
    }

    // Load persisted state, restoring the active preset and overrides.
    function load() {
      const st = storage();
      if (!st) return false;
      try {
        const raw = st.getItem(PERSIST_KEY);
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (data && data.activePreset != null) {
          if (!presets.has(data.activePreset)) return false;
          activePreset = data.activePreset;
        }
        if (data && data.overrides && typeof data.overrides === 'object') {
          for (const k of Object.keys(data.overrides)) {
            if (widgets.has(k)) overrides.set(k, !!data.overrides[k]);
          }
        }
        return true;
      } catch (e) { return false; }
    }

    function reset() {
      activePreset = null;
      overrides.clear();
    }

    return {
      registerWidget: registerWidget,
      registerPreset: registerPreset,
      selectPreset: selectPreset,
      getActivePreset: getActivePreset,
      setWidgetOverride: setWidgetOverride,
      clearWidgetOverride: clearWidgetOverride,
      getOverrides: getOverrides,
      getVisibility: getVisibility,
      getPresetVisibility: getPresetVisibility,
      save: save,
      load: load,
      reset: reset,
      get widgets() { return Array.from(widgets.values()); },
      get presets() { return Array.from(presets.values()); },
    };
  }

  // Standard widget set used by the built-in presets. No new widget types —
  // these configure the existing widget registry.
  const STANDARD_WIDGETS = [
    { id: 'speedo', label: 'Speedometer', defaultVisible: true },
    { id: 'hud', label: 'HUD overlay', defaultVisible: true },
    { id: 'map', label: 'Map', defaultVisible: false },
    { id: 'compass', label: 'Compass', defaultVisible: false },
    { id: 'assists', label: 'Assists indicator', defaultVisible: true },
    { id: 'telemetry', label: 'Telemetry / performance', defaultVisible: false },
  ];

  // Built-in preset contents (SPEC §6.2.2.1 / §6.2.3.1). Driving is a minimal
  // HUD showing only essential information; Casual adds approachable aids and
  // information. Light Racing shows speed/gear/route/timing/basic telemetry;
  // Competitive Racing adds detailed telemetry and tire/vehicle info.
  const PRESET_DEFINITIONS = {
    driving: {
      name: 'Driving',
      widgets: { speedo: true, hud: false, map: false, compass: false, assists: false, telemetry: false },
    },
    casual: {
      name: 'Casual',
      widgets: { speedo: true, hud: true, map: true, compass: true, assists: true, telemetry: false },
    },
    lightRacing: {
      name: 'Light Racing',
      widgets: { speedo: true, hud: false, map: false, compass: false, assists: false, telemetry: true, gear: true, timing: true, route: true, tire: false },
    },
    competitiveRacing: {
      name: 'Competitive Racing',
      widgets: { speedo: true, hud: false, map: true, compass: false, assists: false, telemetry: true, gear: true, timing: true, route: true, tire: true },
    },
    performance: {
      name: 'Performance Monitoring',
      widgets: { speedo: false, hud: false, map: false, compass: false, assists: false, telemetry: false, gear: false, timing: false, route: false, tire: false, fps: true, frameTime: true, diagnostics: true, coords: false, seed: false, physics: false, ai: false, logs: false, devControls: false },
    },
    debugging: {
      name: 'Debugging',
      widgets: { speedo: false, hud: false, map: false, compass: false, assists: false, telemetry: false, gear: false, timing: false, route: false, tire: false, fps: true, frameTime: true, diagnostics: true, coords: true, seed: true, physics: true, ai: true, logs: true, devControls: true },
    },
  };

  // Racing-specific widgets (SPEC §6.2.3.1). Widget configuration only — no
  // new telemetry data sources. These complement the standard widget set.
  const RACING_WIDGETS = [
    { id: 'gear', label: 'Gear indicator', defaultVisible: false },
    { id: 'timing', label: 'Timing', defaultVisible: false },
    { id: 'route', label: 'Route / next checkpoint', defaultVisible: false },
    { id: 'tire', label: 'Tire / vehicle info', defaultVisible: false },
  ];

  // Diagnostic widgets (SPEC §6.2.4.1). Widget configuration only — no new
  // profiling sources; values come from real measurements.
  const DIAGNOSTIC_WIDGETS = [
    { id: 'fps', label: 'FPS', defaultVisible: false },
    { id: 'frameTime', label: 'Frame time', defaultVisible: false },
    { id: 'diagnostics', label: 'Diagnostics', defaultVisible: false },
    { id: 'coords', label: 'Coordinates', defaultVisible: false },
    { id: 'seed', label: 'Seed / chunks', defaultVisible: false },
    { id: 'physics', label: 'Physics state', defaultVisible: false },
    { id: 'ai', label: 'AI state', defaultVisible: false },
    { id: 'logs', label: 'Logs', defaultVisible: false },
    { id: 'devControls', label: 'Developer controls', defaultVisible: false },
  ];

  // Register the standard widgets and the Driving/Casual presets on a system.
  // Returns the system for convenience.
  function registerStandardPresets(system) {
    for (const w of STANDARD_WIDGETS) system.registerWidget(w.id, w);
    for (const id of ['driving', 'casual']) {
      system.registerPreset(id, PRESET_DEFINITIONS[id]);
    }
    return system;
  }

  // Register the racing widgets and the Light/Competitive Racing presets.
  // Assumes the standard widgets are already registered (call
  // registerStandardPresets first) so the racing presets can reference them.
  function registerRacingPresets(system) {
    for (const w of RACING_WIDGETS) {
      if (!system.widgets.find((x) => x.id === w.id)) system.registerWidget(w.id, w);
    }
    for (const id of ['lightRacing', 'competitiveRacing']) {
      system.registerPreset(id, PRESET_DEFINITIONS[id]);
    }
    return system;
  }

  // Register the diagnostic widgets and the Performance/Debugging presets.
  // Assumes the standard (and optionally racing) widgets are already
  // registered so the presets can reference them.
  function registerDiagnosticPresets(system) {
    for (const w of DIAGNOSTIC_WIDGETS) {
      if (!system.widgets.find((x) => x.id === w.id)) system.registerWidget(w.id, w);
    }
    for (const id of ['performance', 'debugging']) {
      system.registerPreset(id, PRESET_DEFINITIONS[id]);
    }
    return system;
  }

  return {
    PERSIST_KEY: PERSIST_KEY,
    STANDARD_WIDGETS: STANDARD_WIDGETS,
    RACING_WIDGETS: RACING_WIDGETS,
    DIAGNOSTIC_WIDGETS: DIAGNOSTIC_WIDGETS,
    PRESET_DEFINITIONS: PRESET_DEFINITIONS,
    createPresetSystem: createPresetSystem,
    registerStandardPresets: registerStandardPresets,
    registerRacingPresets: registerRacingPresets,
    registerDiagnosticPresets: registerDiagnosticPresets,
  };
});
