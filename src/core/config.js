// DRIVE AMERICA — core/config.js
// Quality tier presets (SPEC §7.2.2.1, issue #327).
// Defines static quality tiers (high / medium / low) across the adaptation
// axes: resolution/render scale, shadows, reflections, lighting, AO,
// volumetrics, particles, vegetation, LOD, traffic, fidelity, and postfx.
// No adaptive logic — static tier definitions only. Tiers are selectable,
// persistable, and invalid tier combinations are rejected.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.tiers = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TIER_ORDER = ['high', 'medium', 'low'];
  const PERSIST_KEY = 'da.quality.tier';

  // The adaptation axes each tier must define consistently.
  const TIERS = {
    high: {
      name: 'high',
      resolutionScale: 1.0,
      shadows: 'high',
      reflections: 'high',
      lighting: 'high',
      ao: 'high',
      volumetrics: 'high',
      particles: 'high',
      vegetation: 'high',
      lod: 'high',
      traffic: 'high',
      fidelity: 'high',
      postfx: 'high',
    },
    medium: {
      name: 'medium',
      resolutionScale: 0.85,
      shadows: 'medium',
      reflections: 'medium',
      lighting: 'medium',
      ao: 'medium',
      volumetrics: 'medium',
      particles: 'medium',
      vegetation: 'medium',
      lod: 'medium',
      traffic: 'medium',
      fidelity: 'medium',
      postfx: 'medium',
    },
    low: {
      name: 'low',
      resolutionScale: 0.7,
      shadows: 'off',
      reflections: 'off',
      lighting: 'low',
      ao: 'off',
      volumetrics: 'off',
      particles: 'low',
      vegetation: 'low',
      lod: 'low',
      traffic: 'low',
      fidelity: 'low',
      postfx: 'off',
    },
  };

  // Every axis each tier must define, and the allowed value ranges per axis.
  const AXES = {
    resolutionScale: { type: 'number', min: 0.1, max: 1.0 },
    shadows: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    reflections: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    lighting: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    ao: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    volumetrics: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    particles: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    vegetation: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    lod: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    traffic: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    fidelity: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
    postfx: { type: 'enum', values: ['off', 'low', 'medium', 'high'] },
  };

  // Validate a tier definition against the axis schema. Returns an error
  // string if invalid, or null if valid.
  function validateTier(tier, name) {
    const label = name || tier && tier.name || 'tier';
    if (!tier || typeof tier !== 'object') return 'tier must be an object: ' + label;
    for (const axis of Object.keys(AXES)) {
      if (!Object.prototype.hasOwnProperty.call(tier, axis)) {
        return 'tier "' + label + '" is missing axis "' + axis + '"';
      }
      const spec = AXES[axis];
      const v = tier[axis];
      if (spec.type === 'number') {
        if (typeof v !== 'number' || !Number.isFinite(v) || v < spec.min || v > spec.max) {
          return 'tier "' + label + '" axis "' + axis + '" has invalid value ' + JSON.stringify(v);
        }
      } else if (spec.type === 'enum') {
        if (spec.values.indexOf(v) < 0) {
          return 'tier "' + label + '" axis "' + axis + '" has invalid value ' + JSON.stringify(v);
        }
      }
    }
    return null;
  }

  // Validate that a tier combination (a full tier object) is self-consistent:
  // every axis must be set and valid. Rejects partial or inconsistent tiers.
  function validateCombination(combo) {
    return validateTier(combo);
  }

  // Create a quality-tier manager. options = { storage, tiers } (tiers optional
  // override to allow custom tier definitions).
  function createTierManager(options) {
    options = options || {};
    const storage = options.storage || null;
    const tiers = options.tiers || TIERS;

    // Validate all tiers at construction; reject invalid definitions.
    const errors = [];
    for (const name of Object.keys(tiers)) {
      const err = validateTier(tiers[name], name);
      if (err) errors.push(err);
    }
    if (errors.length) throw new Error('invalid quality tiers: ' + errors.join('; '));

    const names = Object.keys(tiers);
    let current = names.indexOf('medium') >= 0 ? 'medium' : names[0];

    function load() {
      if (!storage) return;
      try {
        const raw = storage.getItem(PERSIST_KEY);
        if (raw && tiers[raw]) current = raw;
      } catch (e) { /* ignore */ }
    }

    function save() {
      if (!storage) return;
      try { storage.setItem(PERSIST_KEY, current); } catch (e) { /* ignore */ }
    }

    function selectTier(name) {
      if (tiers[name] == null) throw new Error('unknown quality tier: ' + name);
      // Validate the selected combination before accepting it.
      const err = validateCombination(tiers[name]);
      if (err) throw new Error(err);
      current = name;
      save();
      return getTier();
    }

    function getTierName() { return current; }

    // Get a full copy of the current tier's axis configuration.
    function getTier() { return Object.assign({}, tiers[current]); }

    // Get a specific tier's configuration.
    function getTierConfig(name) {
      if (tiers[name] == null) throw new Error('unknown quality tier: ' + name);
      return Object.assign({}, tiers[name]);
    }

    function listTiers() {
      return names.map((n) => Object.assign({}, tiers[n]));
    }

    function reset() {
      current = names.indexOf('medium') >= 0 ? 'medium' : names[0];
      if (storage) { try { storage.removeItem(PERSIST_KEY); } catch (e) { /* ignore */ } }
      return getTierName();
    }

    load();

    return {
      selectTier: selectTier,
      getTierName: getTierName,
      getTier: getTier,
      getTierConfig: getTierConfig,
      listTiers: listTiers,
      reset: reset,
      get persistKey() { return PERSIST_KEY; },
    };
  }

  return {
    TIER_ORDER: TIER_ORDER,
    TIERS: TIERS,
    AXES: AXES,
    PERSIST_KEY: PERSIST_KEY,
    validateTier: validateTier,
    validateCombination: validateCombination,
    createTierManager: createTierManager,
  };
});
