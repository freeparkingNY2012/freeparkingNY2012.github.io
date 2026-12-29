// DRIVE AMERICA — game/config.js
// Configuration system (SPEC §1.4 configuration, issue #216). Defines the default
// configuration schema, validates and merges user overrides, and persists to
// localStorage. All values are deterministic and validated against type bounds.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.config = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Default configuration. Each entry has a type, default value, and bounds.
  const SCHEMA = {
    // rendering
    render: {
      drawDistance: { type: 'number', default: 2, min: 1, max: 4 },
      shadowQuality: { type: 'select', default: 'medium', options: ['off', 'low', 'medium', 'high'] },
      tonemap: { type: 'select', default: 'reinhard', options: ['none', 'reinhard', 'aces'] },
      aa: { type: 'select', default: 'fxaa', options: ['off', 'fxaa', 'msaa'] },
      vsync: { type: 'bool', default: true },
    },
    // physics
    physics: {
      dt: { type: 'number', default: 1 / 120, min: 1 / 240, max: 1 / 30 },
      damageScale: { type: 'number', default: 1.0, min: 0, max: 3 },
      gripBase: { type: 'number', default: 1.0, min: 0.2, max: 3 },
    },
    // world
    world: {
      seed: { type: 'string', default: 'drive-america' },
      chunkSize: { type: 'number', default: 500, min: 200, max: 1000 },
      terrainResolution: { type: 'number', default: 32, min: 16, max: 64 },
    },
    // audio
    audio: {
      masterVolume: { type: 'number', default: 0.7, min: 0, max: 1 },
      sfxEnabled: { type: 'bool', default: true },
    },
    // ui
    ui: {
      showHud: { type: 'bool', default: true },
      showSpeedometer: { type: 'bool', default: true },
    },
    // input calibration
    input: {
      steerSensitivity: { type: 'number', default: 1.0, min: 0.2, max: 2.0 },
      steerDeadzone: { type: 'number', default: 0.05, min: 0, max: 0.5 },
      throttleDeadzone: { type: 'number', default: 0.05, min: 0, max: 0.5 },
      invertSteer: { type: 'bool', default: false },
    },
    // traffic
    traffic: {
      density: { type: 'number', default: 0.5, min: 0, max: 1 },
      maxVehicles: { type: 'number', default: 60, min: 0, max: 500 },
      speedLimitScale: { type: 'number', default: 1.0, min: 0.1, max: 2 },
    },
    // weather
    weather: { type: 'select', options: ['clear', 'rain'], default: 'clear' },
  };

  // Deep clone of a plain object.
  function clone(obj) {
    const out = {};
    for (const k of Object.keys(obj)) out[k] = obj[k] && typeof obj[k] === 'object' ? clone(obj[k]) : obj[k];
    return out;
  }

  // Build a full default config from the schema.
  function defaults() {
    const out = {};
    for (const section of Object.keys(SCHEMA)) {
      out[section] = {};
      for (const key of Object.keys(SCHEMA[section])) {
        out[section][key] = SCHEMA[section][key].default;
      }
    }
    return out;
  }

  // Validate a single value against its schema entry. Returns { ok, value, error }.
  function validateValue(entry, value) {
    if (entry.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false, error: 'not a number' };
      if (entry.min != null && value < entry.min) return { ok: false, error: 'below min ' + entry.min };
      if (entry.max != null && value > entry.max) return { ok: false, error: 'above max ' + entry.max };
      return { ok: true, value: value };
    }
    if (entry.type === 'bool') {
      if (typeof value !== 'boolean') return { ok: false, error: 'not a boolean' };
      return { ok: true, value: value };
    }
    if (entry.type === 'select') {
      if (entry.options.indexOf(value) < 0) return { ok: false, error: 'not an option' };
      return { ok: true, value: value };
    }
    if (entry.type === 'string') {
      if (typeof value !== 'string') return { ok: false, error: 'not a string' };
      return { ok: true, value: value };
    }
    return { ok: false, error: 'unknown type' };
  }

  // Merge a user config over defaults, validating each value. Invalid values are
  // rejected (fall back to default). Returns { config, errors:[] }.
  function merge(user) {
    const base = defaults();
    const errors = [];
    if (!user || typeof user !== 'object') return { config: base, errors: errors };
    for (const section of Object.keys(user)) {
      if (!SCHEMA[section]) { errors.push('unknown section: ' + section); continue; }
      for (const key of Object.keys(user[section])) {
        if (!SCHEMA[section][key]) { errors.push('unknown key: ' + section + '.' + key); continue; }
        const v = validateValue(SCHEMA[section][key], user[section][key]);
        if (v.ok) base[section][key] = v.value;
        else errors.push(section + '.' + key + ': ' + v.error);
      }
    }
    return { config: base, errors: errors };
  }

  // Persist a config to localStorage as JSON. Returns true on success.
  function save(config, storage) {
    storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!storage) return false;
    try { storage.setItem('da.config', JSON.stringify(config)); return true; } catch (e) { return false; }
  }

  // Load a config from localStorage, validated against the schema.
  function load(storage) {
    storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!storage) return defaults();
    try {
      const raw = storage.getItem('da.config');
      if (!raw) return defaults();
      const parsed = JSON.parse(raw);
      return merge(parsed).config;
    } catch (e) {
      return defaults();
    }
  }

  return {
    SCHEMA: SCHEMA,
    clone: clone,
    defaults: defaults,
    validateValue: validateValue,
    merge: merge,
    save: save,
    load: load,
  };
});
