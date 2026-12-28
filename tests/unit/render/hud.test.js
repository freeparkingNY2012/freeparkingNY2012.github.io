"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadHUD() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "render", "hud.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "hud.js" });
  return DA.renderHUD;
}

test("hud: widget set covers the driving instruments", () => {
  const mod = loadHUD();
  const names = Object.keys(mod.WIDGETS);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(names.sort())), JSON.parse(JSON.stringify(["fuel", "gear", "rpm", "speed", "time"])));
});

test("hud: widget state is built from simulation values", () => {
  const mod = loadHUD();
  const state = mod.buildWidgetState({ speedKmh: 120, rpm: 3500, fuel: 75, gear: 4, timeLabel: "14:30" });
  assert.strictEqual(state.speed, 120);
  assert.strictEqual(state.rpm, 3500);
  assert.strictEqual(state.fuel, 75);
  assert.strictEqual(state.gear, 4);
  assert.strictEqual(state.time, "14:30");
});

test("hud: gauge values are clamped to their domain", () => {
  const mod = loadHUD();
  const state = mod.buildWidgetState({ speedKmh: 300, rpm: 9000, fuel: 150 });
  assert.strictEqual(state.speed, 220);
  assert.strictEqual(state.rpm, 7000);
  assert.strictEqual(state.fuel, 100);
});

test("hud: missing simulation values default safely", () => {
  const mod = loadHUD();
  const state = mod.buildWidgetState({});
  assert.strictEqual(state.speed, 0);
  assert.strictEqual(state.fuel, 0);
});

test("hud: changed widgets are detected between frames", () => {
  const mod = loadHUD();
  const a = mod.buildWidgetState({ speedKmh: 50, fuel: 80 });
  const b = mod.buildWidgetState({ speedKmh: 60, fuel: 80 });
  const changed = mod.changedWidgets(b, a);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(changed)), JSON.parse(JSON.stringify(["speed"])));
  // First frame marks everything changed.
  assert.deepStrictEqual(JSON.parse(JSON.stringify(mod.changedWidgets(a, null))),
                         JSON.parse(JSON.stringify(Object.keys(a))));
});

test("hud: frame budget policy is frame-rate aware", () => {
  const mod = loadHUD();
  assert.strictEqual(mod.budgetDecision(4, 8, 1).draw, true);
  assert.strictEqual(mod.budgetDecision(12, 8, 1).draw, false, "over budget odd frame skips");
  assert.strictEqual(mod.budgetDecision(12, 8, 2).draw, true, "over budget even frame reduces rate");
  assert.ok(mod.budgetDecision(12, 8, 1).reason === "budget-exceeded");
});

test("hud: gauge arc maps value to the 270-degree sweep", () => {
  const mod = loadHUD();
  const empty = mod.gaugeArc(0, 0, 220, 0, 0, 1);
  const full = mod.gaugeArc(220, 0, 220, 0, 0, 1);
  const mid = mod.gaugeArc(110, 0, 220, 0, 0, 1);
  assert.strictEqual(empty.endAngle, Math.PI * 0.75, "zero value ends at start");
  assert.ok(Math.abs(full.endAngle - (Math.PI * 0.75 - Math.PI * 1.5)) < 1e-9, "full value sweeps 270 degrees");
  assert.ok(Math.abs(mid.endAngle - (Math.PI * 0.75 - Math.PI * 0.75)) < 1e-9, "midpoint sweeps half");
  assert.ok(empty.radius > 0);
});

test("hud: bar rect scales with value", () => {
  const mod = loadHUD();
  const half = mod.barRect(50, 0, 100, 0, 0, 100, 10);
  assert.strictEqual(half.width, 50);
  assert.strictEqual(half.height, 10);
  const empty = mod.barRect(0, 0, 100, 0, 0, 100, 10);
  assert.strictEqual(empty.width, 0);
});

test("hud: draw primitives cover all widget kinds", () => {
  const mod = loadHUD();
  const ctrl = new mod.HUDController();
  const prims = ctrl.drawPrimitives({ speed: 100, rpm: 3000, fuel: 50, gear: 3, time: "12:00" });
  const kinds = new Set(prims.map((p) => p.kind));
  assert.ok(kinds.has("arc"), "gauges produce arcs");
  assert.ok(kinds.has("rect"), "fuel produces a bar");
  assert.ok(kinds.has("text"), "gear and time produce text");
  assert.strictEqual(prims.length, 5);
});

test("hud: controller updates and tracks changed widgets across frames", () => {
  const mod = loadHUD();
  const ctrl = new mod.HUDController();
  const f1 = ctrl.update({ speedKmh: 50, fuel: 80, gear: 2, timeLabel: "08:00" }, 4);
  assert.strictEqual(f1.draw, true);
  assert.strictEqual(f1.changed.length, 5, "first frame marks all widgets");

  const f2 = ctrl.update({ speedKmh: 60, fuel: 80, gear: 2, timeLabel: "08:00" }, 4);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(f2.changed)), JSON.parse(JSON.stringify(["speed"])));

  const f3 = ctrl.update({ speedKmh: 60, fuel: 70, gear: 2, timeLabel: "08:00" }, 4);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(f3.changed)), JSON.parse(JSON.stringify(["fuel"])));
});

test("hud: controller skips drawing when over budget", () => {
  const mod = loadHUD();
  const ctrl = new mod.HUDController({ budgetMs: 5 });
  ctrl.update({ speedKmh: 50 }, 4); // frame 1, within budget
  ctrl.update({ speedKmh: 52 }, 12); // frame 2, over budget -> reduced rate
  const skipped = ctrl.update({ speedKmh: 55 }, 12); // frame 3, over budget -> skip
  assert.strictEqual(skipped.draw, false);
  assert.strictEqual(skipped.reason, "budget-exceeded");
  // Frame state is preserved: the next within-budget frame still draws.
  const next = ctrl.update({ speedKmh: 60 }, 4);
  assert.strictEqual(next.draw, true);
});

test("hud: overlay manager updates DOM elements", () => {
  const mod = loadHUD();
  const elements = {
    speedEl: { textContent: "" },
    fuelEl: { textContent: "" },
  };
  const fakeDoc = { getElementById: (id) => elements[id] || null };
  const overlay = new mod.OverlayManager(fakeDoc);
  overlay.register("speed", "speedEl");
  overlay.register("fuel", "fuelEl");
  const updated = overlay.update({ speed: 88, fuel: 42 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(updated)), JSON.parse(JSON.stringify(["speed", "fuel"])));
  assert.strictEqual(elements.speedEl.textContent, "88");
  assert.strictEqual(elements.fuelEl.textContent, "42");
});

test("hud: overlay manager handles missing elements and clears", () => {
  const mod = loadHUD();
  const fakeDoc = { getElementById: () => null };
  const overlay = new mod.OverlayManager(fakeDoc);
  overlay.register("speed", "missing");
  // Missing element: widget is tracked but produces no DOM write.
  const updated = overlay.update({ speed: 50 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(updated)), JSON.parse(JSON.stringify(["speed"])));
  overlay.unregister("speed");
  overlay.update({ speed: 60 });
  assert.strictEqual(overlay._elements.size, 0);
  overlay.clear();
  assert.strictEqual(overlay._elements.size, 0);
});

test("hud: overlay manager without a document still tracks widgets", () => {
  const mod = loadHUD();
  const overlay = new mod.OverlayManager(null);
  overlay.register("gear", "gearEl");
  const updated = overlay.update({ gear: 5 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(updated)), JSON.parse(JSON.stringify(["gear"])));
});
