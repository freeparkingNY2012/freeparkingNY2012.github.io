// DRIVE AMERICA — vehicle/profiles.js
// Simulation profile system (SPEC §6.3.1.1, issue #314).
// Arcade / assisted / simulation / hardcore profiles that configure assists
// and detail over ONE shared simulation model. DOM-free and deterministic.
//
// Non-goal: no separate physics models per profile. Every profile uses the same
// underlying model (MODEL_CONFIG); profiles only tune assist strength and
// detail level. This keeps the model consistent while allowing accessibility
// and realism to scale.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.profiles = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PERSIST_KEY = 'da.profile';

  // The single shared simulation model. Identical for every profile — profiles
  // do not swap physics models, they only configure assists and detail.
  const MODEL_CONFIG = {
    model: 'shared-driving-v1',
    fixedStep: 1 / 120,
    substeps: 2,
  };

  // Profile definitions. Each configures assists and detail over the shared model.
  const PROFILE_DEFINITIONS = {
    arcade: {
      name: 'Arcade',
      assists: { stabilityControl: true, tractionControl: true, antiLockBrake: true, autoBraking: true, autoSteering: true, rubberBand: 0.3 },
      detail: { telemetryDetail: 'basic', damageModel: 'off', tireModel: 'off' },
    },
    assisted: {
      name: 'Assisted',
      assists: { stabilityControl: true, tractionControl: true, antiLockBrake: true, autoBraking: false, autoSteering: false, rubberBand: 0.1 },
      detail: { telemetryDetail: 'basic', damageModel: 'simple', tireModel: 'off' },
    },
    simulation: {
      name: 'Simulation',
      assists: { stabilityControl: false, tractionControl: false, antiLockBrake: true, autoBraking: false, autoSteering: false, rubberBand: 0.0 },
      detail: { telemetryDetail: 'standard', damageModel: 'standard', tireModel: 'standard' },
    },
    hardcore: {
      name: 'Hardcore',
      assists: { stabilityControl: false, tractionControl: false, antiLockBrake: false, autoBraking: false, autoSteering: false, rubberBand: 0.0 },
      detail: { telemetryDetail: 'detailed', damageModel: 'full', tireModel: 'full' },
    },
  };

  // Create a profile system. options = { storage } (mockable backend).
  function createProfileSystem(options) {
    options = options || {};
    const profiles = new Map();
    for (const id of Object.keys(PROFILE_DEFINITIONS)) profiles.set(id, Object.assign({ id: id }, PROFILE_DEFINITIONS[id]));
    let activeProfile = null;

    function storage() {
      if (options.storage) return options.storage;
      if (typeof localStorage !== 'undefined') return localStorage;
      return null;
    }

    // Resolve the active profile's assist + detail settings.
    function getSettings() {
      const def = activeProfile ? profiles.get(activeProfile) : null;
      return {
        profile: activeProfile,
        name: def ? def.name : null,
        assists: def ? Object.assign({}, def.assists) : {},
        detail: def ? Object.assign({}, def.detail) : {},
      };
    }

    // Select a profile. Validates the id and applies its settings.
    function selectProfile(id) {
      if (id != null && !profiles.has(id)) throw new Error('unknown profile: ' + id);
      activeProfile = id;
      return getSettings();
    }

    function getActiveProfile() { return activeProfile; }

    // The shared model config — identical for every profile.
    function getModelConfig() { return Object.assign({}, MODEL_CONFIG); }

    // Persist the active profile. Returns true on success.
    function save() {
      const st = storage();
      if (!st) return false;
      try { st.setItem(PERSIST_KEY, JSON.stringify({ activeProfile: activeProfile })); return true; }
      catch (e) { return false; }
    }

    // Load a persisted profile selection.
    function load() {
      const st = storage();
      if (!st) return false;
      try {
        const raw = st.getItem(PERSIST_KEY);
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (data && data.activeProfile != null) {
          if (!profiles.has(data.activeProfile)) return false;
          activeProfile = data.activeProfile;
        }
        return true;
      } catch (e) { return false; }
    }

    function reset() { activeProfile = null; }

    return {
      selectProfile: selectProfile,
      getSettings: getSettings,
      getActiveProfile: getActiveProfile,
      getModelConfig: getModelConfig,
      save: save,
      load: load,
      reset: reset,
      get profiles() { return Array.from(profiles.values()); },
    };
  }

  return {
    PERSIST_KEY: PERSIST_KEY,
    MODEL_CONFIG: MODEL_CONFIG,
    PROFILE_DEFINITIONS: PROFILE_DEFINITIONS,
    createProfileSystem: createProfileSystem,
  };
});
