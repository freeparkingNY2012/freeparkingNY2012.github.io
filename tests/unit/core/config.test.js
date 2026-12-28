"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadConfig() {
  const DA = {};
  const sandbox = { DA, Math, console, JSON };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "core", "config.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "config.js" });
  return DA.config;
}

test("config: defaults load unchanged", () => {
  const cfg = loadConfig();
  const c = new cfg.Config();
  assert.strictEqual(c.get("graphics", "tier"), "medium");
  assert.strictEqual(c.get("simulation", "profile"), "assisted");
  assert.strictEqual(c.get("audio", "masterVolume"), 0.8);
});

test("config: overrides merge without mutating defaults", () => {
  const cfg = loadConfig();
  const c = new cfg.Config();
  c.applyOverrides({ graphics: { renderScale: 0.75 }, audio: { muted: true } });
  assert.strictEqual(c.get("graphics", "renderScale"), 0.75);
  assert.strictEqual(c.get("audio", "muted"), true);
  // Defaults untouched.
  assert.strictEqual(cfg.DEFAULTS.graphics.renderScale, 1.0);
  // Unrelated keys preserved.
  assert.strictEqual(c.get("graphics", "shadows"), true);
});

test("config: unknown section is rejected", () => {
  const cfg = loadConfig();
  const c = new cfg.Config();
  assert.throws(() => c.applyOverrides({ nonsense: { a: 1 } }), /unknown section/);
  assert.throws(() => c.set("nonsense", "a", 1), /unknown section/);
  assert.throws(() => c.set("graphics", "nonsense", 1), /unknown key/);
});

test("config: profile overlays apply and compose", () => {
  const cfg = loadConfig();
  const c = new cfg.Config();
  c.applyProfile("hardcore");
  assert.strictEqual(c.get("simulation", "profile"), "hardcore");
  assert.strictEqual(c.get("simulation", "abs"), false);
  assert.strictEqual(c.get("simulation", "damageSeverity"), 1.0);
  assert.throws(() => c.applyProfile("nonsense"), /unknown simulation profile/);
});

test("config: tiers apply consistently and scale traffic", () => {
  const cfg = loadConfig();
  const c = new cfg.Config();
  const before = c.get("traffic", "density");
  c.applyTier("low");
  assert.strictEqual(c.get("graphics", "tier"), "low");
  assert.strictEqual(c.get("graphics", "shadows"), false);
  assert.ok(c.get("traffic", "density") < before);
  c.applyTier("high");
  assert.ok(c.get("traffic", "density") > before);
  assert.throws(() => c.applyTier("nonsense"), /unknown quality tier/);
});

test("config: snapshot is isolated from later mutation", () => {
  const cfg = loadConfig();
  const c = new cfg.Config();
  const snap = c.snapshot();
  c.set("graphics", "renderScale", 0.5);
  assert.strictEqual(snap.graphics.renderScale, 1.0);
});
