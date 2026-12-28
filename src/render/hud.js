// Drive America — canvas HUD and DOM overlay rendering (task 3.8.1.1).
// Canvas HUD drawing primitives, DOM overlay management, and the widget
// update pipeline driven from simulation state. DOM access is isolated so
// the pipeline logic is testable headlessly.
DA.renderHUD = (function () {
  "use strict";

  // Widget definitions: which simulation values feed which HUD element.
  const WIDGETS = {
    speed: { kind: "gauge", source: "speedKmh", label: "km/h", min: 0, max: 220 },
    rpm: { kind: "gauge", source: "rpm", label: "rpm", min: 0, max: 7000 },
    fuel: { kind: "bar", source: "fuel", label: "Fuel", min: 0, max: 100 },
    gear: { kind: "text", source: "gear", label: "GEAR" },
    time: { kind: "text", source: "timeLabel", label: "" },
  };

  // Frame-budget aware update: the pipeline only redraws widgets whose
  // values changed, and skips the whole HUD when the budget is exhausted.
  function buildWidgetState(sim, prev) {
    const values = {};
    for (const [name, def] of Object.entries(WIDGETS)) {
      const raw = sim[def.source];
      let v;
      if (raw === undefined || raw === null) v = def.min;
      else if (def.min !== undefined && def.max !== undefined) {
        v = Math.max(def.min, Math.min(def.max, raw));
      } else {
        v = raw;
      }
      values[name] = v;
    }
    return values;
  }

  // Decide which widgets need a redraw given previous values.
  function changedWidgets(current, prev) {
    if (!prev) return Object.keys(current);
    const out = [];
    for (const [name, v] of Object.entries(current)) {
      // undefined === undefined is not a change; only genuine value
      // differences (including missing -> defined) trigger a redraw.
      if (prev[name] !== v) out.push(name);
    }
    return out;
  }

  // Frame-budget policy: given elapsed ms and budget ms, decide whether
  // the HUD should draw this frame.
  function budgetDecision(elapsedMs, budgetMs, frames) {
    const budget = budgetMs === undefined ? 8 : budgetMs;
    if (elapsedMs <= budget) return { draw: true, reason: "within-budget" };
    // On a tight budget, draw at most every other frame.
    if (frames % 2 === 0) return { draw: true, reason: "reduced-rate" };
    return { draw: false, reason: "budget-exceeded" };
  }

  // Draw a gauge arc primitive as pure data (arc geometry for canvas).
  // value/min/max map to an angle in [-PI*0.75, PI*0.75] (270-degree sweep).
  function gaugeArc(value, min, max, centerX, centerY, radius) {
    const t = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
    const start = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    return {
      kind: "arc",
      centerX, centerY, radius,
      startAngle: start,
      endAngle: start - sweep * t,
      clockwise: true,
    };
  }

  // Draw a progress bar primitive as pure data.
  function barRect(value, min, max, x, y, width, height) {
    const t = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
    return { kind: "rect", x, y, width: width * t, height, fill: true };
  }

  // DOM overlay management: register/remove overlay elements and update
  // their text content from widget state. Requires a document-like object.
  class OverlayManager {
    constructor(document) {
      this.document = document;
      this._elements = new Map();
      this._widgets = new Map();
    }

    register(widgetName, elementId) {
      if (typeof document !== "undefined" && !this.document) {
        this.document = document;
      }
      const el = this.document ? this.document.getElementById(elementId) : null;
      this._elements.set(widgetName, { id: elementId, el });
    }

    unregister(widgetName) {
      this._elements.delete(widgetName);
    }

    // Update all registered overlay elements from widget values.
    update(widgetValues) {
      const updated = [];
      for (const [name, info] of this._elements) {
        const v = widgetValues[name];
        if (v === undefined) continue;
        if (info.el && typeof info.el.textContent === "string") {
          info.el.textContent = String(v);
        }
        updated.push(name);
      }
      return updated;
    }

    clear() {
      this._elements.clear();
    }
  }

  // Full HUD controller: owns widget state and the update pipeline.
  class HUDController {
    constructor(options) {
      const opts = options || {};
      this.budgetMs = opts.budgetMs === undefined ? 8 : opts.budgetMs;
      this.prev = null;
      this.frames = 0;
      this.overlay = new OverlayManager(opts.document);
    }

    // Frame update: returns { draw, widgets, changed } for the renderer.
    update(sim, elapsedMs) {
      this.frames++;
      const decision = budgetDecision(elapsedMs, this.budgetMs, this.frames);
      if (!decision.draw) {
        return { draw: false, reason: decision.reason, widgets: {}, changed: [] };
      }
      const current = buildWidgetState(sim, this.prev);
      const changed = changedWidgets(current, this.prev);
      this.prev = Object.assign({}, current);
      return {
        draw: true,
        reason: decision.reason,
        widgets: current,
        changed,
      };
    }

    // Draw primitives for a widget value set (pure data).
    drawPrimitives(widgets) {
      const prims = [];
      for (const [name, def] of Object.entries(WIDGETS)) {
        const v = widgets[name];
        if (v === undefined) continue;
        if (def.kind === "gauge") {
          prims.push(Object.assign({ widget: name }, gaugeArc(v, def.min, def.max, 0, 0, 1)));
        } else if (def.kind === "bar") {
          prims.push(Object.assign({ widget: name }, barRect(v, def.min, def.max, 0, 0, 1, 0.2)));
        } else {
          prims.push({ kind: "text", widget: name, text: String(v) });
        }
      }
      return prims;
    }
  }

  return { WIDGETS, HUDController, OverlayManager, buildWidgetState, changedWidgets, budgetDecision, gaugeArc, barRect };
})();
