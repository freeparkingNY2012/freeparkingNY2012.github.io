// Drive America — adaptive quality controller (task 7.2.1.1).
// Frame-time-driven quality adjustment with stability guards and
// tiered step changes. Scales existing quality settings only — no
// new effects. User manual settings are respected via a lock.
// DOM-free.
DA.perf_adaptive = (function () {
  "use strict";

  // Tiers from least to most demanding.
  const TIERS = ["low", "medium", "high"];

  const DEFAULTS = {
    degradeMs: 25,         // mean frame time above which a window is "bad"
    upgradeMs: 14,         // mean frame time below which a window is "good"
    badWindowsForDegrade: 2,   // consecutive bad windows before stepping down
    goodWindowsForUpgrade: 2,  // consecutive good windows before stepping up
    cooldownWindows: 2,    // windows to wait after any change (anti-oscillation)
    windowSize: 30,        // frames per evaluation window
    maxTier: "high",
    minTier: "low",
  };

  function tierIndex(tier) {
    return TIERS.indexOf(tier);
  }

  // Create the adaptive controller.
  // opts: { onChange, params }
  function createAdaptiveController(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const callbacks = {
      onChange: (opts && opts.onChange) || null,
    };

    const state = {
      tier: p.minTier,
      manual: false,        // user locked quality manually
      window: [],           // frames in the current window
      badWindows: 0,
      goodWindows: 0,
      windowsSinceChange: 0,
      history: [],
    };

    function clampTier(tier) {
      const idx = tierIndex(tier);
      if (idx < 0) return p.minTier;
      return TIERS[Math.min(TIERS.length - 1, Math.max(0, idx))];
    }

    // Manual control: set a tier and optionally lock the controller.
    function setManual(tier, lock) {
      const target = tier ? clampTier(tier) : state.tier;
      state.tier = target;
      if (lock === true) state.manual = true;
      if (lock === false) state.manual = false;
      return state.tier;
    }

    function lock() {
      state.manual = true;
    }

    function unlock() {
      state.manual = false;
    }

    function isLocked() {
      return state.manual;
    }

    function current() {
      return state.tier;
    }

    // Step one tier down/up (never more — tiered step changes).
    function stepDown() {
      const idx = tierIndex(state.tier);
      if (idx <= 0) return { ok: false, reason: "already-lowest" };
      state.tier = TIERS[idx - 1];
      return { ok: true, reason: "stepped-down" };
    }

    function stepUp() {
      const idx = tierIndex(state.tier);
      if (idx >= TIERS.length - 1) return { ok: false, reason: "already-highest" };
      state.tier = TIERS[idx + 1];
      return { ok: true, reason: "stepped-up" };
    }

    // Feed one measured frame time (ms). Evaluates windows and
    // applies stability-guarded adjustments. Returns the decision.
    function observe(frameMs) {
      if (state.manual) {
        return { tier: state.tier, changed: false, action: "none", reason: "manual-lock" };
      }
      if (!Number.isFinite(frameMs) || frameMs < 0) {
        return { tier: state.tier, changed: false, action: "none", reason: "invalid-sample" };
      }
      state.window.push(frameMs);
      if (state.window.length < p.windowSize) {
        return { tier: state.tier, changed: false, action: "collecting", reason: "window-incomplete" };
      }
      const mean = state.window.reduce((s, v) => s + v, 0) / state.window.length;
      state.window = [];
      state.windowsSinceChange++;

      // Classify the window.
      const bad = mean > p.degradeMs;
      const good = mean < p.upgradeMs;
      state.badWindows = bad ? state.badWindows + 1 : 0;
      state.goodWindows = good ? state.goodWindows + 1 : 0;

      // Stability guard: no change during the cooldown window.
      if (state.windowsSinceChange <= p.cooldownWindows) {
        return { tier: state.tier, changed: false, action: "none", reason: "cooldown" };
      }

      let decision = { tier: state.tier, changed: false, action: "none", reason: "stable" };
      // Degrade: sustained bad windows.
      if (bad && state.badWindows >= p.badWindowsForDegrade) {
        const result = stepDown();
        if (result.ok) {
          state.badWindows = 0;
          state.goodWindows = 0;
          state.windowsSinceChange = 0;
          decision = { tier: state.tier, changed: true, action: "degrade", reason: "sustained slow frames" };
        } else {
          decision = { tier: state.tier, changed: false, action: "none", reason: result.reason };
        }
      } else if (good && state.goodWindows >= p.goodWindowsForUpgrade) {
        const result = stepUp();
        if (result.ok) {
          state.badWindows = 0;
          state.goodWindows = 0;
          state.windowsSinceChange = 0;
          decision = { tier: state.tier, changed: true, action: "upgrade", reason: "sustained fast frames" };
        } else {
          decision = { tier: state.tier, changed: false, action: "none", reason: result.reason };
        }
      }

      if (decision.changed && callbacks.onChange) {
        callbacks.onChange(state.tier, decision.action);
      }
      state.history.push(decision);
      return decision;
    }

    // Reset to the minimum tier and clear all guard state.
    function reset() {
      state.tier = p.minTier;
      state.manual = false;
      state.window = [];
      state.badWindows = 0;
      state.goodWindows = 0;
      state.windowsSinceChange = 0;
      state.history = [];
    }

    return {
      state,
      TIERS,
      setManual,
      lock,
      unlock,
      isLocked,
      current,
      observe,
      reset,
    };
  }

  return {
    TIERS,
    DEFAULTS,
    createAdaptiveController,
  };
})();
