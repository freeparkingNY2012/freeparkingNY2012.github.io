// DRIVE AMERICA — perf/adaptive.js
// Adaptive quality controller (SPEC §7.2.1.1, issue #326).
// Frame-time-driven quality adjustment with stability guards and tiered step
// changes. Adjusts the existing quality settings (no new effects) based on
// measured frame behavior. DOM-free.
//
// Adjustments are driven by the mean / p95 frame time (ms) over a rolling
// window. Sustained frames above the slow threshold step quality DOWN; frames
// comfortably fast for a sustained period step quality UP. Stability guards
// (a cooldown between changes, hysteresis via separate down/up thresholds, and
// a change counter) prevent oscillation. Manual (user-locked) settings are
// respected — the controller will not override a manual choice.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.adaptive = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TIER_ORDER = ['high', 'medium', 'low'];

  const DEFAULTS = {
    slowThreshold: 26, // ms mean above this -> step down (below ~38fps)
    fastThreshold: 18, // ms mean below this -> eligible to step up (~55fps)
    p95SlowThreshold: 50, // ms p95 above this -> step down
    fastDuration: 3, // sustained fast frames required before stepping up
    slowDuration: 2, // sustained slow frames required before stepping down
    windowSize: 30, // rolling sample window
    cooldownFrames: 30, // minimum frames between any adjustment
  };

  function clampTier(tier) {
    // tier is a numeric index; clamp into the valid range.
    const i = Math.floor(Number(tier));
    if (!Number.isFinite(i) || i < 0) return 0;
    return i;
  }

  function makeState() {
    return {
      tier: 1,
      auto: true,
      samples: [],
      fastStreak: 0,
      slowStreak: 0,
      framesSinceAdjust: 0,
      lastTier: 1,
      lastChange: -1,
      history: [],
    };
  }

  // Create an adaptive quality controller. options:
  //   { settings: [tierNames], manual: tierName, ...DEFAULTS }
  function createAdaptiveController(options) {
    options = options || {};
    const cfg = Object.assign({}, DEFAULTS, options);
    const settings = (options.settings && options.settings.length)
      ? options.settings.slice() : TIER_ORDER.slice();
    const state = makeState();
    const startIndex = settings.indexOf(options.manual) >= 0
      ? settings.indexOf(options.manual)
      : Math.max(0, Math.min(settings.length - 1, settings.indexOf(options.startTier) >= 0 ? settings.indexOf(options.startTier) : 0));
    state.tier = startIndex;
    state.lastTier = startIndex;
    state.auto = options.manual == null;

    function currentTier() {
      const i = clampTier(state.tier);
      return settings[i] != null ? settings[i] : 'medium';
    }

    function pushSample(ms) {
      const v = Number(ms);
      if (!Number.isFinite(v) || v < 0) return false;
      state.samples.push(v);
      while (state.samples.length > cfg.windowSize) state.samples.shift();
      return true;
    }

    function stats() {
      const s = state.samples;
      const n = s.length;
      if (n === 0) return { mean: 0, p95: 0, count: 0 };
      const sorted = s.slice().sort((a, b) => a - b);
      const sum = s.reduce((a, b) => a + b, 0);
      const mean = sum / n;
      const p95idx = 0.95 * (n - 1);
      const lo = Math.floor(p95idx);
      const hi = Math.ceil(p95idx);
      const p95 = sorted[lo] * (1 - (p95idx - lo)) + sorted[hi] * (p95idx - lo);
      return { mean: mean, p95: p95, count: n };
    }

    // Evaluate one frame. Returns the (possibly new) tier name.
    function evaluate(ms) {
      pushSample(ms);
      if (!state.auto) {
        state.framesSinceAdjust++;
        return currentTier();
      }
      const s = stats();

      // Not enough samples yet.
      if (s.count < Math.min(cfg.windowSize, 10)) {
        state.framesSinceAdjust++;
        return currentTier();
      }

      const slow = s.mean > cfg.slowThreshold || s.p95 > cfg.p95SlowThreshold;
      const fast = s.mean < cfg.fastThreshold && s.p95 < cfg.p95SlowThreshold;

      // Cooldown: do not adjust again until it elapses.
      if (state.framesSinceAdjust < cfg.cooldownFrames) {
        state.framesSinceAdjust++;
        state.fastStreak = 0;
        state.slowStreak = 0;
        return currentTier();
      }

      if (slow) {
        state.slowStreak++;
        state.fastStreak = 0;
      } else if (fast) {
        state.fastStreak++;
        state.slowStreak = 0;
      } else {
        state.slowStreak = 0;
        state.fastStreak = 0;
      }

      let changed = false;
      // Tiered step changes: step down one tier (toward low = higher index)
      // on sustained slow frames, step up one tier only after a longer
      // sustained fast period.
      if (state.slowStreak >= cfg.slowDuration && state.tier < settings.length - 1) {
        state.tier++;
        state.slowStreak = 0;
        changed = true;
      } else if (state.fastStreak >= cfg.fastDuration && state.tier > 0) {
        state.tier--;
        state.fastStreak = 0;
        changed = true;
      }

      if (changed) {
        state.framesSinceAdjust = 0;
        state.lastTier = state.tier;
        state.lastChange = state.history.length;
        state.history.push({ tier: settings[state.tier], mean: s.mean, p95: s.p95 });
      } else {
        state.framesSinceAdjust++;
      }
      return currentTier();
    }

    // Constrain the controller to a specific tier (user manual setting).
    function setManual(tier) {
      if (tier == null) {
        state.auto = true;
        return currentTier();
      }
      const i = settings.indexOf(tier);
      if (i < 0) throw new Error('unknown quality tier: ' + tier);
      state.tier = i;
      state.lastTier = i;
      state.auto = false;
      return currentTier();
    }

    // Re-enable automatic control.
    function setAuto() {
      state.auto = true;
      return currentTier();
    }

    function reset() {
      const manual = state.auto ? null : settings[state.tier];
      const t = makeState();
      t.tier = manual != null ? settings.indexOf(manual) : 1;
      t.lastTier = t.tier;
      t.auto = manual == null;
      Object.assign(state, t);
      return currentTier();
    }

    return {
      evaluate: evaluate,
      getTier: currentTier,
      getStats: stats,
      setManual: setManual,
      setAuto: setAuto,
      isAuto: function () { return state.auto; },
      getChangeCount: function () { return state.history.length; },
      getLastChange: function () { return state.history.length ? state.history[state.history.length - 1] : null; },
      getHistory: function () { return state.history.slice(); },
      reset: reset,
      get tiers() { return settings.slice(); },
    };
  }

  return {
    TIER_ORDER: TIER_ORDER,
    DEFAULTS: DEFAULTS,
    createAdaptiveController: createAdaptiveController,
  };
});
