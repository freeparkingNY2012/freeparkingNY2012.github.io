// Drive America — driving HUD (task 6.1.5.1).
// Core driving information (speed, gear, essentials) wired to
// simulation state via the render HUD pipeline (task 3.8.1.1) and
// telemetry sampling (task 4.2.2.1). DOM access is injected.
DA.ui_hud = (function () {
  "use strict";

  const DEFAULTS = {
    frameBudgetMs: 8,       // max HUD draw time per frame
    speedToKmh: 3.6,        // m/s -> km/h
    updateEveryFrames: 1,   // redraw cadence (1 = every frame)
    timeFormat: "HH:MM",    // clock label format for the HUD
  };

  // Format a gear value into a HUD label.
  // Gear 0 is neutral; negative values are reverse.
  function formatGear(gear) {
    if (gear == null || !isFinite(gear)) return "N";
    const g = Math.round(gear);
    if (g < 0) return "R";
    if (g === 0) return "N";
    return "G" + g;
  }

  // Convert a telemetry sample into the widget-input shape the render
  // HUD expects: { speedKmh, rpm, fuel, gear, timeLabel }.
  function sampleToWidgetInput(sample, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const speedKmh = sample && sample.speed != null ? sample.speed * p.speedToKmh : 0;
    const gear = sample && sample.gear != null ? formatGear(sample.gear) : "N";
    const timeLabel = sample && sample.t != null ? formatTime(sample.t, p.timeFormat) : "--:--";
    return {
      speedKmh: speedKmh,
      rpm: (sample && sample.rpm != null) ? sample.rpm : 0,
      fuel: (sample && sample.fuel != null) ? sample.fuel : 0,
      gear: gear,
      timeLabel: timeLabel,
    };
  }

  // Format sim time (seconds) as a clock label.
  function formatTime(t, fmt) {
    if (t == null || !isFinite(t)) return "--:--";
    const format = fmt || DEFAULTS.timeFormat;
    const total = Math.max(0, Math.floor(t));
    const h = Math.floor(total / 3600) % 24;
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (format === "HH:MM:SS") return pad(h) + ":" + pad(m) + ":" + pad(s);
    return pad(h) + ":" + pad(m);
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  // Create the driving HUD controller.
  // opts: { params, renderHud (DA.renderHud), telemetry (optional),
  //         document (optional DOM for overlay), onDraw }
  function createHud(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const renderHud = (opts && opts.renderHud) || null;
    if (!renderHud) throw new Error("createHud requires renderHud (DA.renderHud)");
    const telemetry = (opts && opts.telemetry) || null;
    const doc = (opts && opts.document) || (typeof document !== "undefined" ? document : null);
    const onDraw = (opts && opts.onDraw) || null;

    const state = {
      visible: true,
      prevValues: null,     // last drawn widget values
      currentValues: null,  // latest computed widget values
      frame: 0,
      drawnFrames: 0,
      lastSample: null,
      skippedFrames: 0,
      overlayRegistered: false,
    };

    // Compute widget values from a sample (or a raw widget input).
    function computeValues(input) {
      const widgetInput = input && (input.speedKmh !== undefined || input.speed !== undefined)
        ? (input.speedKmh !== undefined ? input : sampleToWidgetInput(input, p))
        : input || {};
      return renderHud.buildWidgetState(widgetInput);
    }

    // One HUD update: sample -> widget values -> changed set -> draw.
    // Returns { values, changed, drawn, skipped }.
    function update(input, elapsedMs) {
      if (!state.visible) return { values: state.currentValues, changed: [], drawn: false, skipped: true };
      const values = computeValues(input);
      state.currentValues = values;

      const changed = renderHud.changedWidgets(values, state.prevValues);
      // Frame-budget policy: skip the draw when the budget is exhausted.
      const decision = renderHud.budgetDecision(elapsedMs != null ? elapsedMs : 0, p.frameBudgetMs, state.frame);
      state.frame++;
      if (!decision.draw) {
        state.skippedFrames++;
        return { values, changed, drawn: false, skipped: true };
      }
      // Render the changed widgets to the DOM overlay.
      state.prevValues = values;
      state.drawnFrames++;
      let drawn = [];
      if (doc && renderHud.OverlayManager) {
        try {
          const overlay = state.overlay || (state.overlay = new renderHud.OverlayManager(doc));
          // Register widgets once, then push the full value set.
          if (!state.overlayRegistered) {
            for (const name of Object.keys(values)) {
              overlay.register(name, "hud-" + name);
            }
            state.overlayRegistered = true;
          }
          drawn = overlay.update(values);
        } catch (e) {
          // A DOM failure must not break the HUD update pipeline.
          drawn = changed.slice();
        }
      } else {
        drawn = changed.slice();
      }
      if (onDraw) onDraw(changed, values);
      return { values, changed, drawn, skipped: false };
    }

    // Update directly from a telemetry stream (newest sample).
    function updateFromTelemetry(elapsedMs) {
      let sample = null;
      if (telemetry && typeof telemetry.latest === "function") {
        sample = telemetry.latest();
      } else if (telemetry && telemetry.lastSample) {
        sample = telemetry.lastSample;
      }
      if (!sample) return update(null, elapsedMs);
      state.lastSample = sample;
      return update(sample, elapsedMs);
    }

    function setVisible(visible) {
      state.visible = !!visible;
    }

    function reset() {
      state.prevValues = null;
      state.currentValues = null;
      state.frame = 0;
      state.drawnFrames = 0;
      state.skippedFrames = 0;
    }

    return {
      state,
      params: p,
      formatGear,
      sampleToWidgetInput,
      formatTime,
      computeValues,
      update,
      updateFromTelemetry,
      setVisible,
      reset,
    };
  }

  return {
    DEFAULTS,
    formatGear,
    sampleToWidgetInput,
    formatTime,
    createHud,
  };
})();
