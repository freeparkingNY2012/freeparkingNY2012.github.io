"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadHud() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "render_hud.js", "ui_hud.js"]) {
    let dir = "ui";
    let actual = f;
    if (f === "math.js") { dir = "core"; }
    else if (f === "render_hud.js") { dir = "render"; actual = "hud.js"; }
    else if (f === "ui_hud.js") { dir = "ui"; actual = "hud.js"; }
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, actual), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return { DA, renderHud: DA.renderHUD, uiHud: DA.ui_hud };
}

// Fake DOM with getElementById.
function fakeDoc() {
  const elements = {};
  return {
    getElementById(id) {
      if (!elements[id]) elements[id] = { textContent: "" };
      return elements[id];
    },
    elements,
  };
}

test("hud: formatGear labels neutral, reverse, and gears", () => {
  const { uiHud } = loadHud();
  assert.strictEqual(uiHud.formatGear(0), "N");
  assert.strictEqual(uiHud.formatGear(-1), "R");
  assert.strictEqual(uiHud.formatGear(1), "G1");
  assert.strictEqual(uiHud.formatGear(5), "G5");
  assert.strictEqual(uiHud.formatGear(null), "N");
  assert.strictEqual(uiHud.formatGear(2.6), "G3");
});

test("hud: sampleToWidgetInput converts telemetry to widget values", () => {
  const { uiHud } = loadHud();
  const input = uiHud.sampleToWidgetInput({
    speed: 30, rpm: 3500, fuel: 75, gear: 3, t: 5430,
  });
  assert.strictEqual(input.speedKmh, 108, "m/s to km/h");
  assert.strictEqual(input.rpm, 3500);
  assert.strictEqual(input.fuel, 75);
  assert.strictEqual(input.gear, "G3");
  assert.strictEqual(input.timeLabel, "01:30");
});

test("hud: formatTime handles HH:MM and HH:MM:SS", () => {
  const { uiHud } = loadHud();
  assert.strictEqual(uiHud.formatTime(0), "00:00");
  assert.strictEqual(uiHud.formatTime(5430), "01:30");
  assert.strictEqual(uiHud.formatTime(5430, "HH:MM:SS"), "01:30:30");
  assert.strictEqual(uiHud.formatTime(3661), "01:01");
  assert.strictEqual(uiHud.formatTime(null), "--:--");
});

test("hud: update computes widget values from a sample", () => {
  const { uiHud, renderHud } = loadHud();
  const hud = uiHud.createHud({ renderHud });
  const r = hud.update({ speed: 40, rpm: 4000, fuel: 60, gear: 2, t: 100 });
  assert.ok(r.values, "values computed");
  assert.strictEqual(r.values.speed, 144);
  assert.strictEqual(r.values.gear, "G2");
  assert.strictEqual(r.values.fuel, 60);
  assert.strictEqual(r.values.rpm, 4000);
  assert.ok(r.drawn.length > 0, "drawn widgets");
  assert.strictEqual(r.skipped, false);
});

test("hud: values match simulation state", () => {
  const { uiHud, renderHud } = loadHud();
  const hud = uiHud.createHud({ renderHud });
  // Telemetry sample mirrors sim state; HUD must show the same values.
  const sample = { speed: 25.5, rpm: 3200, fuel: 80, gear: 4, t: 3600 };
  const r = hud.update(sample);
  assert.strictEqual(r.values.speed, 91.8, "km/h conversion");
  assert.strictEqual(r.values.gear, "G4");
  assert.strictEqual(r.values.fuel, 80);
  assert.strictEqual(r.values.rpm, 3200);
});

test("hud: changed widgets are detected between updates", () => {
  const { uiHud, renderHud } = loadHud();
  const hud = uiHud.createHud({ renderHud });
  hud.update({ speed: 30, rpm: 3000, fuel: 50, gear: 1, t: 10 });
  const r = hud.update({ speed: 30, rpm: 3000, fuel: 50, gear: 1, t: 10 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.changed)), [], "no change");
  const r2 = hud.update({ speed: 60, rpm: 3000, fuel: 50, gear: 1, t: 10 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r2.changed)), ["speed"]);
});

test("hud: HUD updates at frame rate and skips on budget exhaustion", () => {
  const { uiHud, renderHud } = loadHud();
  const hud = uiHud.createHud({ renderHud });
  // Within budget: drawn every frame.
  for (let i = 0; i < 5; i++) {
    const r = hud.update({ speed: 50 + i, rpm: 3000, fuel: 70, gear: 3, t: i }, 4);
    assert.ok(r.drawn.length > 0, "drawn widgets at frame " + i);
    assert.strictEqual(r.skipped, false);
  }
  assert.strictEqual(hud.state.drawnFrames, 5);
  assert.strictEqual(hud.state.skippedFrames, 0);
  // Over budget: draws skipped (changedWidgets still computed).
  const r = hud.update({ speed: 80, rpm: 3000, fuel: 70, gear: 3, t: 5 }, 50);
  assert.strictEqual(r.drawn, false);
  assert.strictEqual(r.skipped, true);
  assert.ok(hud.state.skippedFrames >= 1);
});

test("hud: DOM overlay receives updated values", () => {
  const { uiHud, renderHud } = loadHud();
  const doc = fakeDoc();
  const hud = uiHud.createHud({ renderHud, document: doc });
  hud.update({ speed: 60, rpm: 3500, fuel: 65, gear: 2, t: 120 });
  assert.strictEqual(doc.elements["hud-speed"].textContent, "216"); // 60 m/s -> km/h
  assert.strictEqual(doc.elements["hud-gear"].textContent, "G2");
  assert.strictEqual(doc.elements["hud-fuel"].textContent, "65");
  // A second update with no changes does not rewrite elements.
  doc.elements["hud-speed"].textContent = "changed";
  const r = hud.update({ speed: 60, rpm: 3500, fuel: 65, gear: 2, t: 120 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.changed)), []);
});

test("hud: onDraw fires with changed widgets", () => {
  const { uiHud, renderHud } = loadHud();
  const draws = [];
  const hud = uiHud.createHud({ renderHud, onDraw: (changed, values) => draws.push([changed, values]) });
  hud.update({ speed: 50, rpm: 3000, fuel: 60, gear: 1, t: 10 });
  hud.update({ speed: 70, rpm: 3000, fuel: 60, gear: 1, t: 10 });
  assert.strictEqual(draws.length, 2);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(draws[1][0])), ["speed"]);
});

test("hud: hidden HUD does not update", () => {
  const { uiHud, renderHud } = loadHud();
  const draws = [];
  const hud = uiHud.createHud({ renderHud, onDraw: () => draws.push(1) });
  hud.setVisible(false);
  const r = hud.update({ speed: 50, rpm: 3000, fuel: 60, gear: 1, t: 10 });
  assert.strictEqual(r.drawn, false);
  assert.strictEqual(r.skipped, true);
  assert.strictEqual(draws.length, 0);
});

test("hud: updateFromTelemetry uses the stream's latest sample", () => {
  const { uiHud, renderHud } = loadHud();
  let latest = { speed: 45, rpm: 3100, fuel: 55, gear: 2, t: 200 };
  const stream = { latest: () => latest };
  const hud = uiHud.createHud({ renderHud, telemetry: stream });
  const r = hud.updateFromTelemetry(4);
  assert.strictEqual(r.values.speed, 162);
  assert.strictEqual(r.values.gear, "G2");
  latest = { speed: 50, rpm: 3100, fuel: 55, gear: 2, t: 200 };
  const r2 = hud.updateFromTelemetry(4);
  assert.strictEqual(r2.values.speed, 180);
});

test("hud: reset clears the draw pipeline", () => {
  const { uiHud, renderHud } = loadHud();
  const hud = uiHud.createHud({ renderHud });
  hud.update({ speed: 50, rpm: 3000, fuel: 60, gear: 1, t: 10 });
  hud.update({ speed: 60, rpm: 3000, fuel: 60, gear: 1, t: 10 });
  hud.reset();
  assert.strictEqual(hud.state.frame, 0);
  assert.strictEqual(hud.state.prevValues, null);
  assert.strictEqual(hud.state.drawnFrames, 0);
});

test("hud: computeValues clamps to widget domains", () => {
  const { uiHud, renderHud } = loadHud();
  const hud = uiHud.createHud({ renderHud });
  const values = hud.computeValues({ speed: 300, rpm: 9000, fuel: 150, gear: 9, t: 1 });
  assert.strictEqual(values.speed, 220, "clamped to max");
  assert.strictEqual(values.rpm, 7000, "clamped to max");
  assert.strictEqual(values.fuel, 100, "clamped to max");
});
