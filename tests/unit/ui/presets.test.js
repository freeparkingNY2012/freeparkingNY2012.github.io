"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadPresets() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "ui", "presets.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "presets.js" });
  return DA.ui_presets;
}

function fakeSave(data) {
  return { load: () => data, save: (d) => { data = d; } };
}

test("presets: registry covers the render HUD widgets", () => {
  const mod = loadPresets();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(mod.WIDGETS)),
    JSON.parse(JSON.stringify(["speed", "gear", "rpm", "fuel", "time", "route", "timing", "tire",
      "fps", "frameTime", "diagnostics", "coordinates", "seed", "physics", "ai", "logs", "dev"])));
});

test("presets: definitions exist for the core presets", () => {
  const mod = loadPresets();
  for (const id of ["driving", "casual", "light-racing", "competitive-racing", "racing",
    "performance", "debugging", "minimal"]) {
    const preset = mod.PRESETS[id];
    assert.ok(preset, "preset exists: " + id);
    assert.strictEqual(preset.id, id);
    assert.ok(preset.visible.length > 0);
    assert.ok(preset.description, "preset has description: " + id);
    for (const w of preset.visible) {
      assert.ok(mod.WIDGETS.includes(w), "widget known: " + w);
    }
  }
});

test("presets: switching presets changes widget visibility", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  assert.strictEqual(c.state.preset, "driving");
  assert.ok(c.isVisible("speed"), "driving keeps speed");
  assert.ok(c.isVisible("gear"), "driving keeps gear");
  assert.ok(!c.isVisible("rpm"), "driving hides rpm (minimal HUD)");
  c.setPreset("minimal");
  assert.strictEqual(c.state.preset, "minimal");
  assert.ok(!c.isVisible("gear"), "minimal hides gear");
  assert.ok(c.isVisible("speed"), "minimal keeps speed");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.effectiveWidgets())), ["speed"]);
});

test("presets: driving preset shows only essential information", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.effectiveWidgets())), ["speed", "gear"]);
});

test("presets: casual preset adds approachable information", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("casual");
  const widgets = c.effectiveWidgets();
  assert.ok(widgets.includes("speed"));
  assert.ok(widgets.includes("gear"));
  assert.ok(widgets.includes("fuel"), "casual shows fuel");
  assert.ok(widgets.includes("rpm"), "casual shows rpm");
});

test("presets: both driving and casual are selectable and persisted", () => {
  const mod = loadPresets();
  const save = fakeSave(null);
  const c = mod.createPresets({ saveSystem: save });
  assert.strictEqual(c.setPreset("casual"), true);
  assert.strictEqual(c.persist(), true);
  const data = save.load();
  assert.strictEqual(data.ui.preset, "casual");
  const c2 = mod.createPresets({ saveSystem: save });
  assert.strictEqual(c2.restore(), true);
  assert.strictEqual(c2.state.preset, "casual");
  c2.setPreset("driving");
  c2.persist();
  const c3 = mod.createPresets({ saveSystem: save });
  c3.restore();
  assert.strictEqual(c3.state.preset, "driving");
});

test("presets: individual widgets override any preset", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  // minimal hides rpm; an override re-shows it.
  c.setPreset("minimal");
  assert.ok(!c.isVisible("rpm"));
  assert.strictEqual(c.setOverride("rpm", true), true);
  assert.ok(c.isVisible("rpm"), "override re-shows rpm");
  // And an override can hide a widget the preset shows.
  assert.strictEqual(c.setOverride("speed", false), true);
  assert.ok(!c.isVisible("speed"), "override hides speed");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.effectiveWidgets())), ["rpm"]);
});

test("presets: overrides apply across preset switches", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setOverride("fuel", true);
  c.setPreset("minimal");
  assert.ok(c.isVisible("fuel"), "override survives preset switch");
  c.setPreset("racing");
  assert.ok(c.isVisible("fuel"), "override survives another switch");
});

test("presets: clearOverride restores the preset value", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("minimal");
  c.setOverride("rpm", true);
  assert.ok(c.isVisible("rpm"));
  assert.strictEqual(c.clearOverride("rpm"), true);
  assert.ok(!c.isVisible("rpm"), "preset value restored");
  assert.strictEqual(c.clearOverride("rpm"), false, "no-op when absent");
});

test("presets: clearAllOverrides restores pure preset visibility", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("minimal");
  c.setOverride("rpm", true);
  c.setOverride("fuel", true);
  c.clearAllOverrides();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.effectiveWidgets())), ["speed"]);
});

test("presets: unknown widgets and presets are rejected", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  assert.strictEqual(c.setOverride("warpDrive", true), false);
  assert.strictEqual(c.setPreset("nonexistent"), false);
  assert.strictEqual(c.state.preset, "driving", "preset unchanged");
});

test("presets: setting the same preset is a no-op", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  assert.strictEqual(c.setPreset("driving"), false);
  assert.strictEqual(c.state.history.length, 0);
  c.setPreset("minimal");
  assert.strictEqual(c.state.history.length, 1);
});

test("presets: onPresetChange fires on switch", () => {
  const mod = loadPresets();
  const changes = [];
  const c = mod.createPresets({ onPresetChange: (id) => changes.push(id) });
  c.setPreset("casual");
  c.setPreset("racing");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(changes)), ["casual", "racing"]);
});

test("presets: preset selection persists", () => {
  const mod = loadPresets();
  const save = fakeSave(null);
  const c = mod.createPresets({ saveSystem: save });
  c.setPreset("racing");
  c.setOverride("fuel", true);
  assert.strictEqual(c.persist(), true);
  const data = save.load();
  assert.strictEqual(data.ui.preset, "racing");
  assert.strictEqual(data.ui.overrides.fuel.visible, true);
});

test("presets: persisted preset and overrides restore", () => {
  const mod = loadPresets();
  const save = fakeSave({ ui: { preset: "minimal", overrides: { rpm: { visible: true } } } });
  const c = mod.createPresets({ saveSystem: save });
  assert.strictEqual(c.restore(), true);
  assert.strictEqual(c.state.preset, "minimal");
  assert.ok(c.isVisible("rpm"), "override restored");
  assert.ok(!c.isVisible("gear"), "minimal hides gear");
});

test("presets: restore without save data keeps defaults", () => {
  const mod = loadPresets();
  const c = mod.createPresets({ saveSystem: fakeSave(null) });
  assert.strictEqual(c.restore(), false);
  assert.strictEqual(c.state.preset, "driving");
  assert.strictEqual(c.state.overrides, undefined ? null : c.state.overrides);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.state.overrides)), {});
});

test("presets: restore ignores malformed overrides", () => {
  const mod = loadPresets();
  const save = fakeSave({ ui: { preset: "casual", overrides: { speed: "yes", bogus: 1 } } });
  const c = mod.createPresets({ saveSystem: save });
  assert.strictEqual(c.restore(), true);
  assert.strictEqual(c.state.preset, "casual");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.state.overrides)), {}, "bad overrides ignored");
});

test("presets: buildView annotates preset vs override visibility", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("minimal");
  c.setOverride("rpm", true);
  const view = c.buildView();
  assert.strictEqual(view.preset, "minimal");
  const rpm = view.widgets.find((w) => w.widget === "rpm");
  assert.strictEqual(rpm.presetVisible, false);
  assert.strictEqual(rpm.override, true);
  assert.strictEqual(rpm.visible, true);
  const speed = view.widgets.find((w) => w.widget === "speed");
  assert.strictEqual(speed.override, null, "no override annotation");
  assert.strictEqual(speed.visible, true);
});

test("presets: reset returns to the default preset without overrides", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("minimal");
  c.setOverride("rpm", true);
  c.reset();
  assert.strictEqual(c.state.preset, "driving");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.state.overrides)), {});
  assert.strictEqual(c.state.history.length, 0);
});

test("presets: light racing shows route/timing/gear information", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("light-racing");
  const widgets = c.effectiveWidgets();
  for (const w of ["speed", "gear", "route", "timing", "rpm"]) {
    assert.ok(widgets.includes(w), "light racing shows " + w);
  }
  assert.ok(!widgets.includes("tire"), "light racing omits tire telemetry");
});

test("presets: competitive racing shows detailed telemetry", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("competitive-racing");
  const widgets = c.effectiveWidgets();
  for (const w of ["speed", "gear", "rpm", "fuel", "timing", "route", "tire"]) {
    assert.ok(widgets.includes(w), "competitive racing shows " + w);
  }
});

test("presets: racing presets are configurable via overrides", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("competitive-racing");
  // Add a widget the preset omits.
  c.setOverride("time", true);
  assert.ok(c.isVisible("time"));
  // Hide a widget the preset shows.
  c.setOverride("tire", false);
  assert.ok(!c.isVisible("tire"));
  c.setPreset("light-racing");
  assert.ok(!c.isVisible("tire"), "override carries over");
  assert.ok(c.isVisible("time"), "override carries over");
});

test("presets: racing presets persist and restore", () => {
  const mod = loadPresets();
  const save = fakeSave(null);
  const c = mod.createPresets({ saveSystem: save });
  c.setPreset("competitive-racing");
  c.setOverride("tire", false);
  c.persist();
  const c2 = mod.createPresets({ saveSystem: save });
  c2.restore();
  assert.strictEqual(c2.state.preset, "competitive-racing");
  assert.ok(!c2.isVisible("tire"));
  c2.setPreset("light-racing");
  assert.strictEqual(c2.isVisible("route"), true);
});

test("presets: performance monitoring shows measurable frame diagnostics", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("performance");
  const widgets = c.effectiveWidgets();
  for (const w of ["fps", "frameTime", "diagnostics"]) {
    assert.ok(widgets.includes(w), "performance shows " + w);
  }
  assert.ok(!widgets.includes("speed"), "performance omits driving readouts");
});

test("presets: debugging preset shows world and physics state", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("debugging");
  const widgets = c.effectiveWidgets();
  for (const w of ["coordinates", "seed", "physics", "ai", "logs", "dev"]) {
    assert.ok(widgets.includes(w), "debugging shows " + w);
  }
});

test("presets: diagnostic presets are configurable via overrides", () => {
  const mod = loadPresets();
  const c = mod.createPresets({});
  c.setPreset("performance");
  c.setOverride("fps", false);
  c.setOverride("speed", true);
  assert.ok(!c.isVisible("fps"), "override hides fps");
  assert.ok(c.isVisible("speed"), "override adds speed");
  c.setPreset("debugging");
  assert.ok(!c.isVisible("fps"), "override carries over to debugging");
  assert.ok(c.isVisible("speed"), "override carries over to debugging");
});

test("presets: diagnostic presets persist and restore", () => {
  const mod = loadPresets();
  const save = fakeSave(null);
  const c = mod.createPresets({ saveSystem: save });
  c.setPreset("debugging");
  c.persist();
  const c2 = mod.createPresets({ saveSystem: save });
  c2.restore();
  assert.strictEqual(c2.state.preset, "debugging");
  assert.ok(c2.isVisible("physics"));
  c2.setPreset("performance");
  assert.ok(c2.isVisible("frameTime"));
});

test("presets: custom default preset is respected", () => {
  const mod = loadPresets();
  const c = mod.createPresets({ params: { defaultPreset: "casual" } });
  assert.strictEqual(c.state.preset, "casual");
  assert.ok(c.isVisible("fuel"));
  assert.ok(c.isVisible("rpm"));
});
