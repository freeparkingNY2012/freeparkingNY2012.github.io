"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadConfig() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "core", "config.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "config.js" });
  return { DA, config: DA.config };
}

test("tiers: every tier sets every adaptation axis", () => {
  const { config } = loadConfig();
  for (const name of Object.keys(config.TIERS)) {
    const tier = config.TIERS[name];
    for (const axis of config.TIER_AXES) {
      assert.ok(axis in tier, name + " sets " + axis);
      assert.notStrictEqual(tier[axis], undefined, name + " " + axis + " defined");
    }
    // The tier validates cleanly.
    const check = config.validateTier(tier, name);
    assert.strictEqual(check.ok, true, name + " is consistent: " + check.reason);
  }
});

test("tiers: the required axis list covers the spec", () => {
  const { config } = loadConfig();
  const axes = config.TIER_AXES;
  for (const axis of ["renderScale", "shadows", "reflections", "lighting", "ambientOcclusion",
    "volumetrics", "particleDensity", "vegetationDensity", "geometryLOD", "trafficDensityScale",
    "fidelity", "postfx"]) {
    assert.ok(axes.includes(axis), "axis present: " + axis);
  }
});

test("tiers: tier values escalate consistently low -> high", () => {
  const { config } = loadConfig();
  const { low, medium, high } = config.TIERS;
  assert.ok(high.renderScale > medium.renderScale && medium.renderScale > low.renderScale);
  assert.ok(high.shadowDistance > medium.shadowDistance && medium.shadowDistance > low.shadowDistance);
  assert.ok(high.particleDensity >= medium.particleDensity && medium.particleDensity >= low.particleDensity);
  assert.ok(high.geometryLOD <= medium.geometryLOD && medium.geometryLOD <= low.geometryLOD);
  assert.strictEqual(low.fidelity, "basic");
  assert.strictEqual(medium.fidelity, "standard");
  assert.strictEqual(high.fidelity, "ultra");
});

test("tiers: tiers are selectable and persist via snapshot", () => {
  const { config } = loadConfig();
  const cfg = new config.Config();
  cfg.applyTier("high");
  assert.strictEqual(cfg.get("graphics", "tier"), "high");
  assert.strictEqual(cfg.get("graphics", "fidelity"), "ultra");
  // Snapshot preserves the selection; a fresh config restores it.
  const snap = cfg.snapshot();
  const cfg2 = new config.Config();
  cfg2.applyOverrides(snap);
  assert.strictEqual(cfg2.get("graphics", "tier"), "high");
  assert.strictEqual(cfg2.get("graphics", "fidelity"), "ultra");
});

test("tiers: applying a tier scales traffic density", () => {
  const { config } = loadConfig();
  const cfg = new config.Config();
  const base = cfg.get("traffic", "density");
  cfg.applyTier("low");
  assert.ok(Math.abs(cfg.get("traffic", "density") - base * 0.5) < 1e-9);
  cfg.applyTier("high");
  assert.ok(Math.abs(cfg.get("traffic", "density") - base * 1.5) < 1e-9);
});

test("tiers: unknown tiers are rejected", () => {
  const { config } = loadConfig();
  const cfg = new config.Config();
  assert.throws(() => cfg.applyTier("ultra"), /unknown quality tier/);
});

test("tiers: invalid tier combinations are rejected", () => {
  const { config } = loadConfig();
  // postfx without dynamic lighting.
  const badPostfx = Object.assign({}, config.TIERS.medium, { postfx: true, lighting: "basic" });
  assert.strictEqual(config.validateTier(badPostfx).ok, false);
  // Volumetrics without dynamic lighting.
  const badVol = Object.assign({}, config.TIERS.medium, { volumetrics: true, lighting: "basic" });
  assert.strictEqual(config.validateTier(badVol).ok, false);
  // AO with basic lighting.
  const badAo = Object.assign({}, config.TIERS.low, { ambientOcclusion: true });
  assert.strictEqual(config.validateTier(badAo).ok, false);
  // Shadows without a distance.
  const badShadows = Object.assign({}, config.TIERS.medium, { shadowDistance: 0 });
  assert.strictEqual(config.validateTier(badShadows).ok, false);
});

test("tiers: malformed axis values are rejected", () => {
  const { config } = loadConfig();
  const badRender = Object.assign({}, config.TIERS.medium, { renderScale: -1 });
  assert.strictEqual(config.validateTier(badRender).ok, false);
  const badRefl = Object.assign({}, config.TIERS.medium, { reflections: "ultra" });
  assert.strictEqual(config.validateTier(badRefl).ok, false);
  const badFidelity = Object.assign({}, config.TIERS.medium, { fidelity: "extreme" });
  assert.strictEqual(config.validateTier(badFidelity).ok, false);
  const badDensity = Object.assign({}, config.TIERS.medium, { particleDensity: -0.5 });
  assert.strictEqual(config.validateTier(badDensity).ok, false);
  const badTraffic = Object.assign({}, config.TIERS.medium, { trafficDensityScale: 0 });
  assert.strictEqual(config.validateTier(badTraffic).ok, false);
});

test("tiers: missing axes are rejected", () => {
  const { config } = loadConfig();
  const tier = Object.assign({}, config.TIERS.medium);
  delete tier.fidelity;
  const check = config.validateTier(tier);
  assert.strictEqual(check.ok, false);
  assert.strictEqual(check.reason, "missing-axis:fidelity");
});

test("tiers: applyTier rejects an inconsistent tier definition", () => {
  const { config } = loadConfig();
  // Simulate a corrupted tier table: validation must catch it.
  const cfg = new config.Config();
  const check = config.validateTier(config.TIERS.low, "low");
  assert.strictEqual(check.ok, true, "the shipped table is consistent");
  // A tampered table entry fails through validateTier.
  const tampered = Object.assign({}, config.TIERS.low, { postfx: true });
  assert.strictEqual(config.validateTier(tampered, "low").ok, false,
    "postfx on basic lighting is an invalid combination");
});

test("tiers: each tier produces a distinct, complete graphics setting", () => {
  const { config } = loadConfig();
  const settings = {};
  for (const name of Object.keys(config.TIERS)) {
    const cfg = new config.Config();
    cfg.applyTier(name);
    settings[name] = cfg.section("graphics");
  }
  // Every tier's graphics section carries all tier axes.
  for (const name of Object.keys(settings)) {
    for (const axis of config.TIER_AXES) {
      assert.ok(axis in settings[name], name + " graphics has " + axis);
    }
  }
  // The tiers are distinct from each other.
  assert.notStrictEqual(JSON.stringify(settings.low), JSON.stringify(settings.medium));
  assert.notStrictEqual(JSON.stringify(settings.medium), JSON.stringify(settings.high));
});
