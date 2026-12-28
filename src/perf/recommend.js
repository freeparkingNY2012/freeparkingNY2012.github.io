// DRIVE AMERICA — perf/recommend.js
// Configuration recommendation and profiles (SPEC §7.1.3.1, issue #325).
// Recommends a quality configuration from measured benchmark results, persists
// and restores profiles, and honors manual overrides that take precedence over
// recommendations. DOM-free.
//
// Non-goal: no adaptive runtime scaling — static recommendation only.
// Honesty gate: recommendations are derived only from measurable frame-time
// metrics (count, mean, p95, fps) and never promise targets that cannot be
// measured from the input results.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.recommend = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TIER_ORDER = ['high', 'medium', 'low'];
  const PERSIST_KEY = 'da.perf.profiles';

  const DEFAULTS = {
    // Measurable thresholds (in fps) used to pick a tier from measurements.
    highFps: 55,
    mediumFps: 38,
  };

  function clampTier(tier) {
    const i = TIER_ORDER.indexOf(tier);
    return i >= 0 ? i : 1;
  }

  function tierName(i) { return TIER_ORDER[Math.max(0, Math.min(TIER_ORDER.length - 1, i))]; }

  // Recommend a quality tier from measured benchmark stats. Only uses
  // measurable metrics; never promises an unmeasurable target. Returns
  // { tier, reason, basedOn } where `basedOn` lists exactly the measurable
  // fields the decision used.
  function recommendFromStats(stats, config) {
    const cfg = Object.assign({}, DEFAULTS, config || {});
    const fps = (stats && Number.isFinite(stats.fps) && stats.fps > 0) ? stats.fps : 0;
    const basedOn = ['fps'];
    let tier, reason;
    if (fps >= cfg.highFps) {
      tier = 'high';
      reason = 'measured fps ' + fps.toFixed(1) + ' meets the high tier threshold (' + cfg.highFps + ' fps)';
    } else if (fps >= cfg.mediumFps) {
      tier = 'medium';
      reason = 'measured fps ' + fps.toFixed(1) + ' meets the medium tier threshold (' + cfg.mediumFps + ' fps)';
    } else {
      tier = 'low';
      reason = 'measured fps ' + fps.toFixed(1) + ' is below the medium tier threshold (' + cfg.mediumFps + ' fps)';
    }
    return { tier: tier, reason: reason, basedOn: basedOn, measuredFps: fps };
  }

  // Build a full quality configuration object (tier + any measured provenance).
  function buildConfig(tier, stats) {
    return {
      tier: tier,
      source: 'measured',
      measuredFps: stats && Number.isFinite(stats.fps) ? stats.fps : 0,
      measuredP95: stats && Number.isFinite(stats.p95) ? stats.p95 : 0,
    };
  }

  // Resolve the effective tier: a manual override wins over the recommendation.
  function resolveEffective(recommendation, manual) {
    if (manual && manual.tier && TIER_ORDER.indexOf(manual.tier) >= 0) {
      return { tier: manual.tier, source: 'manual', overridden: recommendation ? recommendation.tier : null };
    }
    const recTier = recommendation ? recommendation.tier : 'medium';
    return { tier: recTier, source: 'measured', overridden: null };
  }

  // Create a recommendation engine. options = { storage, config }.
  function createRecommender(options) {
    options = options || {};
    const storage = options.storage || null;
    const cfg = Object.assign({}, DEFAULTS, options.config || {});
    let profiles = {};
    let lastRecommendation = null;
    let manualOverride = null;

    function loadProfiles() {
      if (!storage) return;
      try {
        const raw = storage.getItem(PERSIST_KEY);
        if (raw) profiles = JSON.parse(raw) || {};
      } catch (e) { profiles = {}; }
    }

    function saveProfiles() {
      if (!storage) return;
      try { storage.setItem(PERSIST_KEY, JSON.stringify(profiles)); } catch (e) { /* ignore */ }
    }

    function saveProfile(name, config) {
      profiles[name] = { name: name, config: config, ts: Date.now() };
      saveProfiles();
      return profiles[name];
    }

    function loadProfile(name) {
      const p = profiles[name];
      return p ? { name: p.name, config: p.config, ts: p.ts } : null;
    }

    function listProfiles() {
      return Object.keys(profiles).map((k) => ({ name: k, config: profiles[k].config, ts: profiles[k].ts }));
    }

    function deleteProfile(name) {
      if (profiles[name]) { delete profiles[name]; saveProfiles(); return true; }
      return false;
    }

    function recommend(stats) {
      lastRecommendation = recommendFromStats(stats, cfg);
      return lastRecommendation;
    }

    function getLastRecommendation() { return lastRecommendation; }

    function setManualOverride(tier) {
      if (tier == null) { manualOverride = null; return; }
      const i = TIER_ORDER.indexOf(tier);
      if (i < 0) throw new Error('unknown quality tier: ' + tier);
      manualOverride = { tier: tier, ts: Date.now() };
    }

    function getManualOverride() { return manualOverride; }

    // Produce the effective configuration: recommendation + manual override.
    function getEffectiveConfig(stats) {
      const rec = stats ? recommendFromStats(stats, cfg) : lastRecommendation;
      const effective = resolveEffective(rec, manualOverride);
      const config = buildConfig(effective.tier, rec);
      config.source = effective.source;
      config.overridden = effective.overridden;
      return config;
    }

    function reset() {
      profiles = {};
      lastRecommendation = null;
      manualOverride = null;
      if (storage) { try { storage.removeItem(PERSIST_KEY); } catch (e) { /* ignore */ } }
    }

    loadProfiles();

    return {
      recommend: recommend,
      getLastRecommendation: getLastRecommendation,
      getEffectiveConfig: getEffectiveConfig,
      setManualOverride: setManualOverride,
      getManualOverride: getManualOverride,
      saveProfile: saveProfile,
      loadProfile: loadProfile,
      listProfiles: listProfiles,
      deleteProfile: deleteProfile,
      reset: reset,
      get config() { return cfg; },
      get persistKey() { return PERSIST_KEY; },
    };
  }

  return {
    TIER_ORDER: TIER_ORDER,
    PERSIST_KEY: PERSIST_KEY,
    DEFAULTS: DEFAULTS,
    recommendFromStats: recommendFromStats,
    buildConfig: buildConfig,
    resolveEffective: resolveEffective,
    createRecommender: createRecommender,
  };
});
