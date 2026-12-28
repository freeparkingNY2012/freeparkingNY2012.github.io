// Drive America — configuration recommendation and profiles
// (task 7.1.3.1).
// Recommends a quality configuration from measured benchmark
// results, persists profiles, and lets manual overrides take
// precedence. Recommendations are honest: a tier is only
// recommended when the measured results actually support its
// frame-time target. Static recommendation only — no adaptive
// runtime scaling. DOM-free.
DA.perf_recommend = (function () {
  "use strict";

  // Frame-time targets per quality tier (milliseconds). A tier is
  // only recommended when the measured p95 frame time meets its
  // target — the honesty gate.
  const TIER_TARGETS = {
    low: { maxFrameMs: 33.3 },     // ~30 fps floor
    medium: { maxFrameMs: 20.0 },  // ~50 fps
    high: { maxFrameMs: 16.7 },    // ~60 fps
  };

  // Tier order from most to least demanding.
  const TIER_ORDER = ["high", "medium", "low"];

  const DEFAULTS = {
    tiers: Object.keys(TIER_TARGETS),
  };

  // Is a tier's recommendation honest given the measurement?
  // stats: a benchmark stats record { p95, mean, ... }. Requires a
  // real measurement with a p95 frame time.
  function isHonest(tier, stats) {
    if (!tier || !TIER_TARGETS[tier]) return { ok: false, reason: "unknown-tier" };
    if (!stats || typeof stats.p95 !== "number" || !Number.isFinite(stats.p95)) {
      return { ok: false, reason: "no-measurement" };
    }
    if (stats.p95 <= TIER_TARGETS[tier].maxFrameMs) return { ok: true, reason: null };
    return { ok: false, reason: "target-not-met" };
  }

  // Recommend a tier from measured results. Returns
  // { tier, reason, targetFrameMs, measuredP95, honest }.
  // candidates: optional list of { id, viable } from detection
  // (task 7.1.1.1); non-viable tiers are skipped.
  function recommendTier(stats, candidates, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const hasCandidates = Array.isArray(candidates) && candidates.length > 0;
    const viable = hasCandidates
      ? candidates.filter((c) => c.viable).map((c) => c.id)
      : p.tiers.slice();
    const tiers = p.tiers.filter((t) => viable.includes(t));
    // Order by demand, most demanding first.
    const ordered = tiers.slice().sort((a, b) => TIER_ORDER.indexOf(a) - TIER_ORDER.indexOf(b));
    if (!stats || typeof stats.p95 !== "number" || !Number.isFinite(stats.p95)) {
      // Honesty gate: never promise a tier without a measurement.
      return {
        tier: null,
        reason: "no-measurement",
        targetFrameMs: null,
        measuredP95: null,
        honest: false,
      };
    }
    for (const tier of ordered) {
      const target = TIER_TARGETS[tier];
      if (stats.p95 <= target.maxFrameMs) {
        return {
          tier,
          reason: "measured p95 meets the tier's frame-time target",
          targetFrameMs: target.maxFrameMs,
          measuredP95: stats.p95,
          honest: true,
        };
      }
    }
    // Nothing meets its target: recommend the least demanding viable
    // tier, flagged as a fallback.
    const fallback = ordered[ordered.length - 1] || null;
    if (fallback) {
      return {
        tier: fallback,
        reason: "measured p95 exceeds all tier targets; falling back to the least demanding tier",
        targetFrameMs: TIER_TARGETS[fallback].maxFrameMs,
        measuredP95: stats.p95,
        honest: true,
      };
    }
    return { tier: null, reason: "no viable tier", targetFrameMs: null, measuredP95: stats.p95, honest: false };
  }

  // Create the recommender. opts: { candidates, saveSystem, params }
  function createRecommender(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const saveSystem = (opts && opts.saveSystem) || null;
    const candidates = (opts && opts.candidates) || null;

    const state = {
      override: null,       // manually chosen tier, if any
      recommendation: null, // last recommendation record
    };

    // Recommend from a measurement stats record. Stores the
    // recommendation but does not apply it.
    function recommend(stats) {
      const rec = recommendTier(stats, candidates, p);
      state.recommendation = rec;
      return rec;
    }

    // The effective tier: the manual override when present, else the
    // latest recommendation.
    function effective() {
      if (state.override) {
        return {
          tier: state.override,
          source: "override",
          reason: "manual override takes precedence over the recommendation",
        };
      }
      if (state.recommendation && state.recommendation.tier) {
        return {
          tier: state.recommendation.tier,
          source: "recommended",
          reason: state.recommendation.reason,
        };
      }
      return { tier: null, source: "none", reason: "no recommendation or override available" };
    }

    // Set a manual override. Unknown tiers are rejected.
    function setOverride(tier) {
      if (!p.tiers.includes(tier)) return { ok: false, reason: "unknown-tier" };
      state.override = tier;
      return { ok: true, reason: null };
    }

    function clearOverride() {
      if (state.override === null) return false;
      state.override = null;
      return true;
    }

    function hasOverride() {
      return state.override !== null;
    }

    // Persist the profile: the effective tier plus whether it was
    // manually overridden.
    function persist() {
      if (!saveSystem || typeof saveSystem.load !== "function" || typeof saveSystem.save !== "function") return false;
      const eff = effective();
      const data = saveSystem.load() || {};
      data.perf = {
        tier: eff.tier,
        source: eff.source,
        override: state.override,
      };
      saveSystem.save(data);
      return true;
    }

    // Restore a persisted profile.
    function restore() {
      if (!saveSystem || typeof saveSystem.load !== "function") return false;
      const data = saveSystem.load();
      if (!data || !data.perf || typeof data.perf !== "object") return false;
      if (state.override === null && data.perf.override != null && p.tiers.includes(data.perf.override)) {
        state.override = data.perf.override;
      }
      if (data.perf.tier && p.tiers.includes(data.perf.tier) && !state.override) {
        // A persisted tier without an override is re-applied as the
        // stored recommendation target.
        state.recommendation = {
          tier: data.perf.tier,
          reason: "restored persisted profile",
          targetFrameMs: null,
          measuredP95: null,
          honest: false,
        };
      }
      return true;
    }

    function reset() {
      state.override = null;
      state.recommendation = null;
    }

    return {
      state,
      TIER_TARGETS,
      recommend,
      effective,
      setOverride,
      clearOverride,
      hasOverride,
      persist,
      restore,
      reset,
    };
  }

  return {
    TIER_TARGETS,
    TIER_ORDER,
    DEFAULTS,
    isHonest,
    recommendTier,
    createRecommender,
  };
})();
