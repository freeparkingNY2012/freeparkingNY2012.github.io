"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadSettings() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "config.js", "settings.js"]) {
    const dir = f === "math.js" ? "core" : (f === "config.js" ? "core" : "ui");
    const actual = f === "settings.js" ? "settings.js" : f;
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, actual), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return { DA, config: DA.config, settings: DA.ui_settings };
}

function fakeSave(data) {
  return { load: () => data, save: (d) => { data = d; } };
}

test("settings: validate accepts well-formed values per type", () => {
  const { settings } = loadSettings();
  const bool = settings.validate({ type: "bool" }, true);
  assert.strictEqual(bool.ok, true);
  const num = settings.validate({ type: "number", min: 0, max: 1 }, 0.5);
  assert.strictEqual(num.ok, true);
  const enumOk = settings.validate({ type: "enum", values: ["a", "b"] }, "a");
  assert.strictEqual(enumOk.ok, true);
});

test("settings: validate rejects invalid values", () => {
  const { settings } = loadSettings();
  assert.strictEqual(settings.validate({ type: "bool" }, "yes").ok, false);
  assert.strictEqual(settings.validate({ type: "number", min: 0, max: 1 }, -0.1).ok, false);
  assert.strictEqual(settings.validate({ type: "number", min: 0, max: 1 }, 1.5).ok, false);
  assert.strictEqual(settings.validate({ type: "number", min: 0, max: 1 }, "0.5").ok, false);
  assert.strictEqual(settings.validate({ type: "enum", values: ["a"] }, "c").ok, false);
});

test("settings: applying a setting updates the config", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg });
  const r = s.set("graphics", "shadows", false);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(cfg.get("graphics", "shadows"), false);
});

test("settings: invalid values are rejected and config unchanged", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg });
  const before = cfg.get("graphics", "shadowDistance");
  const r = s.set("graphics", "shadowDistance", 9999);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "above-max");
  assert.strictEqual(cfg.get("graphics", "shadowDistance"), before);
});

test("settings: boolean toggle applies without restart", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg });
  s.set("graphics", "postfx", false);
  assert.strictEqual(cfg.get("graphics", "postfx"), false);
  s.set("graphics", "postfx", true);
  assert.strictEqual(cfg.get("graphics", "postfx"), true);
});

test("settings: tier change applies through the tier machinery", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const tierChanges = [];
  const s = settings.createSettings({ config: cfg, onTierChange: (t) => tierChanges.push(t) });
  const r = s.set("graphics", "tier", "high");
  assert.strictEqual(r.ok, true);
  assert.strictEqual(cfg.get("graphics", "tier"), "high");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(tierChanges)), ["high"]);
});

test("settings: profile change applies through the profile machinery", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const profileChanges = [];
  const s = settings.createSettings({ config: cfg, onProfileChange: (p) => profileChanges.push(p) });
  const r = s.set("simulation", "profile", "hardcore");
  assert.strictEqual(r.ok, true);
  assert.strictEqual(cfg.get("simulation", "profile"), "hardcore");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(profileChanges)), ["hardcore"]);
});

test("settings: every setting persists and restores", () => {
  const { config, settings } = loadSettings();
  let data = null;
  const save = { load: () => data, save: (d) => { data = d; } };
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg, saveSystem: save });
  // Change a spread of settings across sections.
  s.set("graphics", "renderScale", 1.2);
  s.set("graphics", "shadows", false);
  s.set("controls", "deadzone", 0.2);
  s.set("controls", "invertY", true);
  s.set("audio", "masterVolume", 0.5);
  s.set("audio", "muted", true);
  s.set("simulation", "abs", false);
  s.persist();

  // A fresh config + settings restores every value.
  const cfg2 = new config.Config();
  const s2 = settings.createSettings({ config: cfg2, saveSystem: save });
  assert.strictEqual(s2.restore(), true);
  assert.strictEqual(cfg2.get("graphics", "renderScale"), 1.2);
  assert.strictEqual(cfg2.get("graphics", "shadows"), false);
  assert.strictEqual(cfg2.get("input", "deadzone"), 0.2);
  assert.strictEqual(cfg2.get("input", "invertY"), true);
  assert.strictEqual(cfg2.get("audio", "masterVolume"), 0.5);
  assert.strictEqual(cfg2.get("audio", "muted"), true);
  assert.strictEqual(cfg2.get("simulation", "abs"), false);
});

test("settings: restore without save data is a no-op", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg, saveSystem: fakeSave(null) });
  assert.strictEqual(s.restore(), false);
});

test("settings: restore with corrupt data fails safely", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg, saveSystem: fakeSave({ settings: { bogusSection: {} } }) });
  assert.strictEqual(s.restore(), false, "corrupt overrides rejected");
});

test("settings: buildView enumerates all sections and values", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg });
  const view = s.buildView();
  const sectionNames = view.map((v) => v.section);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(sectionNames)),
    JSON.parse(JSON.stringify(["graphics", "controls", "simulation", "audio"])));
  // Every entry has a current value matching the config.
  for (const section of view) {
    for (const entry of section.entries) {
      const cfgValue = cfg.get(section.section === "controls" ? "input" : section.section, entry.key);
      assert.strictEqual(entry.value, cfgValue, entry.section + "." + entry.key);
    }
  }
});

test("settings: keyboard navigation moves between rows", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg });
  s.setVisible(true);
  assert.strictEqual(s.state.focusedRow, 0);
  s.handleKey("ArrowDown", 0);
  assert.strictEqual(s.state.focusedRow, 1);
  s.handleKey("ArrowUp", 1);
  assert.strictEqual(s.state.focusedRow, 0);
  // Enter at the bottom clamps.
  for (let i = 0; i < 100; i++) s.handleKey("ArrowDown", i);
  const rows = s.buildView().reduce((n, v) => n + v.entries.length, 0);
  assert.strictEqual(s.state.focusedRow, rows - 1);
});

test("settings: Enter cycles booleans and enums", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg });
  s.setVisible(true);
  // Find the postfx row (boolean) and cycle it.
  const rows = s.buildView();
  const graphics = rows[0];
  const postfxIdx = graphics.entries.findIndex((e) => e.key === "postfx");
  s.state.focusedRow = postfxIdx;
  const before = cfg.get("graphics", "postfx");
  s.handleKey("Enter", 0);
  assert.strictEqual(cfg.get("graphics", "postfx"), !before);

  // Cycle an enum: tier low -> medium -> high -> low.
  const tierIdx = graphics.entries.findIndex((e) => e.key === "tier");
  s.state.focusedRow = tierIdx;
  s.handleKey("Enter", 1);
  assert.strictEqual(cfg.get("graphics", "tier"), "high"); // medium -> high
  s.handleKey("Enter", 2);
  assert.strictEqual(cfg.get("graphics", "tier"), "low"); // high -> low
});

test("settings: hidden settings ignore input", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg });
  assert.strictEqual(s.handleKey("ArrowDown", 0), null);
  assert.strictEqual(s.handleKey("Enter", 0), null);
});

test("settings: onChange fires on applied settings", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const changes = [];
  const s = settings.createSettings({ config: cfg, onChange: (sec, key, val) => changes.push([sec, key, val]) });
  s.set("audio", "masterVolume", 0.3);
  s.set("audio", "muted", true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(changes)),
    JSON.parse(JSON.stringify([["audio", "masterVolume", 0.3], ["audio", "muted", true]])));
});

test("settings: reset clears navigation state", () => {
  const { config, settings } = loadSettings();
  const cfg = new config.Config();
  const s = settings.createSettings({ config: cfg });
  s.setVisible(true);
  s.handleKey("ArrowDown", 0);
  s.persist();
  s.reset();
  assert.strictEqual(s.state.focusedRow, 0);
  assert.strictEqual(s.state.history.length, 0);
});
