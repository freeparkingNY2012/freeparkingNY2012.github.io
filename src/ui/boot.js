// Drive America — boot and loading flow (task 6.1.1.1).
// Capability checks, asset-free loading, transition to the main menu,
// and an unsupported-browser screen. No gameplay init here.
// DOM access is injected (document/navigator/window), keeping the
// module testable without a real browser.
DA.ui_boot = (function () {
  "use strict";

  // Capabilities required to run the game.
  const REQUIRED = ["webgl2", "canvas", "requestAnimationFrame"];

  const DEFAULTS = {
    loadingDelay: 0,         // artificial loading delay (ms); 0 = instant
    loadingMinFrames: 1,     // minimum rAF frames before loading completes
    maxLoadingFrames: 60,    // safety cap on loading frames
    unsupportedMessage: "Your browser does not support the required WebGL features. Please use a modern browser to play Drive America.",
    unsupportedTitle: "Unsupported browser",
  };

  // Probe the environment for supported capabilities.
  // env: { document, navigator, window, requestAnimationFrame }
  // Returns { supported, missing, capabilities }.
  function checkCapabilities(bootEnv, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const env = bootEnv || {};
    const win = env.window || (typeof window !== "undefined" ? window : null);
    const nav = env.navigator || (typeof navigator !== "undefined" ? navigator : null);
    const doc = env.document || (typeof document !== "undefined" ? document : null);

    const caps = {
      webgl2: false,
      canvas: false,
      requestAnimationFrame: false,
      webgl: false,
    };
    if (win && win.WebGL2RenderingContext && win.document) {
      caps.webgl2 = !!win.WebGL2RenderingContext;
    }
    // WebGL2 support is detected via a canvas context probe when a
    // document is available; otherwise fall back to context presence.
    if (doc && doc.createElement) {
      try {
        const canvas = doc.createElement("canvas");
        caps.canvas = !!(canvas && canvas.getContext);
        const gl = canvas.getContext && canvas.getContext("webgl2");
        caps.webgl2 = !!gl || caps.webgl2;
        const gl1 = canvas.getContext && canvas.getContext("webgl");
        caps.webgl = !!gl1;
      } catch (e) {
        // A throwing context probe means the browser cannot provide
        // WebGL; keep the defaults.
      }
    } else if (win && win.WebGL2RenderingContext) {
      caps.webgl2 = true;
    }
    if (typeof (win && win.requestAnimationFrame) === "function" || typeof env.requestAnimationFrame === "function") {
      caps.requestAnimationFrame = true;
    }

    const missing = REQUIRED.filter((c) => !caps[c]);
    return { supported: missing.length === 0, missing, capabilities: caps };
  }

  // Create the boot flow controller.
  // env: injected environment (document/navigator/window/rAF)
  // opts: { params, onReady, onUnsupported }
  function createBoot(env, opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const callbacks = {
      onReady: (opts && opts.onReady) || null,
      onUnsupported: (opts && opts.onUnsupported) || null,
    };
    const state = {
      phase: "checking",   // checking | loading | ready | unsupported
      supported: null,
      missing: [],
      capabilities: null,
      loadingFrames: 0,
      message: null,
      title: null,
      finished: false,
    };
    return {
      params: p,
      state,
      callbacks,
      env,
      // Run the capability check. Returns the check result and moves
      // to either the loading phase or the unsupported screen.
      check() {
        const result = checkCapabilities(this.env, this.params);
        state.supported = result.supported;
        state.missing = result.missing;
        state.capabilities = result.capabilities;
        if (!result.supported) {
          state.phase = "unsupported";
          state.title = this.params.unsupportedTitle;
          state.message = this.params.unsupportedMessage;
          if (callbacks.onUnsupported) callbacks.onUnsupported(state);
        } else {
          state.phase = "loading";
          state.startTime = 0;
        }
        return result;
      },
      // Advance the loading phase one rAF tick. Loading is asset-free:
      // it completes after loadingMinFrames ticks and the configured
      // delay, without any network access. Returns true when done.
      tick(now) {
        if (state.phase !== "loading") return state.finished;
        state.loadingFrames++;
        const framesOk = state.loadingFrames >= this.params.loadingMinFrames;
        const timeOk = now == null ? this.params.loadingDelay <= 0
          : (now - state.startTime) >= this.params.loadingDelay;
        if (framesOk && timeOk) return this.finishLoading();
        return false;
      },
      finishLoading() {
        if (state.phase !== "loading") return state.finished;
        state.phase = "ready";
        state.finished = true;
        if (callbacks.onReady) callbacks.onReady(state);
        return true;
      },
      // Full boot run: check, then complete loading synchronously when
      // the delay is zero. Returns the final state.
      run() {
        this.check();
        if (state.phase === "unsupported") return state;
        state.startTime = 0;
        // Asset-free loading: no fetch, no network; completes locally.
        this.finishLoading();
        return state;
      },
      // Render the unsupported screen into a document-like target.
      // Returns true if a screen was rendered.
      renderUnsupported(target) {
        if (state.phase !== "unsupported") return false;
        const doc = target && target.document ? target.document : target;
        if (!doc || !doc.getElementById) return false;
        const titleEl = doc.getElementById("boot-title");
        const msgEl = doc.getElementById("boot-message");
        if (titleEl) titleEl.textContent = state.title || this.params.unsupportedTitle;
        if (msgEl) msgEl.textContent = state.message || this.params.unsupportedMessage;
        return true;
      },
      // Render the loading screen state into a document-like target.
      renderLoading(target) {
        if (state.phase !== "loading") return false;
        const doc = target && target.document ? target.document : target;
        if (!doc || !doc.getElementById) return false;
        const el = doc.getElementById("boot-loading");
        if (el) el.textContent = "Loading Drive America...";
        return true;
      },
    };
  }

  return {
    REQUIRED,
    DEFAULTS,
    checkCapabilities,
    createBoot,
  };
})();
