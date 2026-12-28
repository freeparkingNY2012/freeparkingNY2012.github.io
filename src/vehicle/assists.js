// DRIVE AMERICA — vehicle/assists.js
// Assists configuration (SPEC §6.3.2.1, issue #316).
// Exposes individual assist and realism toggles wired to the simulation:
// ABS, traction control, stability control, steering assistance, damage
// severity, tire temperature/wear, mechanical failures, weather influence,
// and fuel/energy management. DOM-free and deterministic.
//
// Non-goal: no new physics models — toggles configure existing systems. When
// an assist is OFF its modifier is neutral, so it does not affect the model
// (applyTo leaves the affected fields unchanged). When ON it applies its
// behavior to the simulation state.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.assists = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PERSIST_KEY = 'da.assists';

  // Default state of each assist toggle. damageSeverity is a level 0..1.
  const ASSIST_DEFAULTS = {
    abs: true,
    tractionControl: true,
    stabilityControl: true,
    steeringAssistance: 0.3,
    damageSeverity: 0.5,
    tireTemperature: true,
    tireWear: true,
    mechanicalFailures: false,
    weatherInfluence: true,
    fuelEnergy: true,
  };

  // Assist metadata: which simulation fields each assist controls when ON.
  const ASSIST_FIELDS = {
    abs: 'wheelLockPrevention',
    tractionControl: 'tractionLimit',
    stabilityControl: 'autoCounterSteer',
    steeringAssistance: 'steeringAssist',
    damageSeverity: 'damageScale',
    tireTemperature: 'tireTempModel',
    tireWear: 'tireWearModel',
    mechanicalFailures: 'failureModel',
    weatherInfluence: 'weatherGrip',
    fuelEnergy: 'fuelManagement',
  };

  // The value each assist applies to its field when ON (off leaves the field
  // unchanged — neutral).
  function assistOnValue(id, current) {
    switch (id) {
      case 'abs': return 1;
      case 'tractionControl': return 0.9;
      case 'stabilityControl': return 1;
      case 'steeringAssistance': return Math.max(0, Math.min(1, Number(current) || 0));
      case 'damageSeverity': return Math.max(0, Math.min(1, Number(current) || 0));
      case 'tireTemperature': return 1;
      case 'tireWear': return 1;
      case 'mechanicalFailures': return 1;
      case 'weatherInfluence': return 1;
      case 'fuelEnergy': return 1;
      default: return 0;
    }
  }

  // Create an assist configuration. options = { storage } (mockable backend).
  function createAssistConfig(options) {
    options = options || {};
    const state = Object.assign({}, ASSIST_DEFAULTS);

    function storage() {
      if (options.storage) return options.storage;
      if (typeof localStorage !== 'undefined') return localStorage;
      return null;
    }

    function isValidId(id) { return Object.prototype.hasOwnProperty.call(ASSIST_DEFAULTS, id); }

    // Toggle an assist. For boolean toggles pass a boolean; for level toggles
    // (steeringAssistance, damageSeverity) pass a number in [0,1].
    function toggle(id, value) {
      if (!isValidId(id)) throw new Error('unknown assist: ' + id);
      if (id === 'steeringAssistance' || id === 'damageSeverity') {
        const v = Number(value);
        if (!Number.isFinite(v)) throw new Error(id + ' requires a number');
        state[id] = Math.max(0, Math.min(1, v));
      } else {
        state[id] = !!value;
      }
      return getSettings();
    }

    function setAll(settings) {
      if (!settings || typeof settings !== 'object') return getSettings();
      for (const id of Object.keys(settings)) toggle(id, settings[id]);
      return getSettings();
    }

    function getSettings() {
      return Object.assign({}, state);
    }

    // Resolve the modifiers the simulation should apply for the current toggles.
    function getModifiers() {
      const out = {};
      for (const id of Object.keys(ASSIST_DEFAULTS)) {
        const on = id === 'steeringAssistance' || id === 'damageSeverity'
          ? Number(state[id]) > 0
          : !!state[id];
        out[id] = on ? assistOnValue(id, state[id]) : 0;
      }
      return out;
    }

    // Apply the active assists to a simulation state. OFF assists leave their
    // field unchanged (neutral), so the model is unaffected when off.
    function applyTo(simState) {
      const out = Object.assign({}, simState || {});
      const mods = getModifiers();
      for (const id of Object.keys(mods)) {
        if (mods[id] !== 0) out[ASSIST_FIELDS[id]] = mods[id];
      }
      return out;
    }

    function save() {
      const st = storage();
      if (!st) return false;
      try { st.setItem(PERSIST_KEY, JSON.stringify(state)); return true; }
      catch (e) { return false; }
    }

    function load() {
      const st = storage();
      if (!st) return false;
      try {
        const raw = st.getItem(PERSIST_KEY);
        if (!raw) return false;
        const data = JSON.parse(raw);
        for (const id of Object.keys(ASSIST_DEFAULTS)) {
          if (data && Object.prototype.hasOwnProperty.call(data, id)) state[id] = data[id];
        }
        return true;
      } catch (e) { return false; }
    }

    function reset() {
      for (const id of Object.keys(ASSIST_DEFAULTS)) state[id] = ASSIST_DEFAULTS[id];
    }

    return {
      toggle: toggle,
      setAll: setAll,
      getSettings: getSettings,
      getModifiers: getModifiers,
      applyTo: applyTo,
      save: save,
      load: load,
      reset: reset,
      get defaults() { return Object.assign({}, ASSIST_DEFAULTS); },
    };
  }

  return {
    PERSIST_KEY: PERSIST_KEY,
    ASSIST_DEFAULTS: ASSIST_DEFAULTS,
    ASSIST_FIELDS: ASSIST_FIELDS,
    createAssistConfig: createAssistConfig,
  };
});
