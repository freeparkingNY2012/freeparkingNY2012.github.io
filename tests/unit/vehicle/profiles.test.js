"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadProfiles() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "profiles.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "profiles.js" });
  return DA.vehicle_profiles;
}

function fakeSave(data) {
  return { load: () => data, save: (d) => { data = d; } };
}

const BASE_PARAMS = { mass: 1400, wheelbase: 2.7, maxSteer: 0.6 };

test("profiles: all four profiles are defined with assist and detail settings", () => {
  const mod = loadProfiles();
  for (const id of ["arcade", "assisted", "simulation", "hardcore"]) {
    const profile = mod.PROFILES[id];
    assert.ok(profile, "profile exists: " + id);
    assert.strictEqual(profile.id, id);
    assert.ok(profile.assists, "profile has assists: " + id);
    assert.ok(profile.detail, "profile has detail: " + id);
    const config = mod.buildConfig(id);
    assert.ok(config, "config builds: " + id);
  }
});

test("profiles: each profile applies its assist and detail settings", () => {
  const mod = loadProfiles();
  const arcade = mod.buildConfig("arcade");
  assert.strictEqual(arcade.abs, true);
  assert.strictEqual(arcade.tractionControl, true);
  assert.strictEqual(arcade.stabilityControl, true);
  assert.strictEqual(arcade.steeringAssistance, 0.5);
  assert.strictEqual(arcade.damageSeverity, 0);
  assert.strictEqual(arcade.mechanicalFailures, false);

  const hardcore = mod.buildConfig("hardcore");
  assert.strictEqual(hardcore.abs, false);
  assert.strictEqual(hardcore.tractionControl, false);
  assert.strictEqual(hardcore.stabilityControl, false);
  assert.strictEqual(hardcore.steeringAssistance, 0);
  assert.strictEqual(hardcore.damageSeverity, 1.0);
  assert.strictEqual(hardcore.mechanicalFailures, true);
});

test("profiles: assists escalate from arcade to hardcore", () => {
  const mod = loadProfiles();
  const steering = ["arcade", "assisted", "simulation", "hardcore"].map((id) => mod.buildConfig(id).steeringAssistance);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(steering)), [0.5, 0.2, 0, 0]);
  const damage = ["arcade", "assisted", "simulation", "hardcore"].map((id) => mod.buildConfig(id).damageSeverity);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(damage)), [0, 0.5, 0.75, 1.0]);
});

test("profiles: the underlying model stays the same across profiles", () => {
  const mod = loadProfiles();
  const params = {};
  for (const id of ["arcade", "assisted", "simulation", "hardcore"]) {
    const out = mod.applyToParams(BASE_PARAMS, id);
    // Base vehicle params are untouched — only the assists block is added.
    assert.strictEqual(out.mass, BASE_PARAMS.mass, "mass preserved");
    assert.strictEqual(out.wheelbase, BASE_PARAMS.wheelbase, "wheelbase preserved");
    assert.strictEqual(out.maxSteer, BASE_PARAMS.maxSteer, "maxSteer preserved");
    assert.strictEqual(out.assists.profile, id);
  }
});

test("profiles: applyToParams only writes profile fields", () => {
  const mod = loadProfiles();
  const out = mod.applyToParams(BASE_PARAMS, "hardcore");
  assert.strictEqual(out.assists.abs, false);
  assert.strictEqual(out.assists.mechanicalFailures, true);
  assert.strictEqual(Object.keys(out).length, Object.keys(BASE_PARAMS).length + 1);
});

test("profiles: unknown profile names are rejected", () => {
  const mod = loadProfiles();
  assert.strictEqual(mod.buildConfig("nonexistent"), null);
  assert.strictEqual(mod.applyToParams(BASE_PARAMS, "nonexistent"), null);
});

test("profiles: profile field validation", () => {
  const mod = loadProfiles();
  assert.strictEqual(mod.validateField("abs", true).ok, true);
  assert.strictEqual(mod.validateField("abs", "yes").ok, false);
  assert.strictEqual(mod.validateField("steeringAssistance", 0.5).ok, true);
  assert.strictEqual(mod.validateField("steeringAssistance", -0.1).ok, false);
  assert.strictEqual(mod.validateField("steeringAssistance", 1.5).ok, false);
  assert.strictEqual(mod.validateField("unknownField", 1).ok, false);
});

test("profiles: selection persists", () => {
  const mod = loadProfiles();
  const save = fakeSave(null);
  const mgr = mod.createProfileManager({ saveSystem: save });
  assert.strictEqual(mgr.select("simulation"), true);
  assert.strictEqual(mgr.persist(), true);
  const data = save.load();
  assert.strictEqual(data.vehicle.profile, "simulation");
});

test("profiles: persisted selection restores", () => {
  const mod = loadProfiles();
  const save = fakeSave({ vehicle: { profile: "hardcore" } });
  const mgr = mod.createProfileManager({ saveSystem: save });
  assert.strictEqual(mgr.restore(), true);
  assert.strictEqual(mgr.current(), "hardcore");
  assert.strictEqual(mgr.config().mechanicalFailures, true);
});

test("profiles: restore without save data keeps the default", () => {
  const mod = loadProfiles();
  const mgr = mod.createProfileManager({ saveSystem: fakeSave(null) });
  assert.strictEqual(mgr.restore(), false);
  assert.strictEqual(mgr.current(), "assisted");
});

test("profiles: manager without saveSystem still selects", () => {
  const mod = loadProfiles();
  const mgr = mod.createProfileManager({});
  assert.strictEqual(mgr.select("arcade"), true);
  assert.strictEqual(mgr.current(), "arcade");
  assert.strictEqual(mgr.persist(), false, "no save system");
});

test("profiles: unknown selection is rejected and history tracks changes", () => {
  const mod = loadProfiles();
  const mgr = mod.createProfileManager({ saveSystem: fakeSave(null) });
  assert.strictEqual(mgr.select("bogus"), false);
  assert.strictEqual(mgr.current(), "assisted", "selection unchanged");
  mgr.select("arcade");
  mgr.select("simulation");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(mgr.state.history)), ["arcade", "simulation"]);
  assert.strictEqual(mgr.select("simulation"), false, "same selection is a no-op");
});

test("profiles: paramsForCurrent uses the active profile", () => {
  const mod = loadProfiles();
  const mgr = mod.createProfileManager({ saveSystem: fakeSave(null) });
  mgr.select("arcade");
  const out = mgr.paramsForCurrent(BASE_PARAMS);
  assert.strictEqual(out.assists.abs, true);
  mgr.select("hardcore");
  const out2 = mgr.paramsForCurrent(BASE_PARAMS);
  assert.strictEqual(out2.assists.abs, false);
  assert.strictEqual(out2.mass, BASE_PARAMS.mass);
});

test("profiles: reset returns to the default profile", () => {
  const mod = loadProfiles();
  const mgr = mod.createProfileManager({ saveSystem: fakeSave(null) });
  mgr.select("hardcore");
  mgr.reset();
  assert.strictEqual(mgr.current(), "assisted");
  assert.strictEqual(mgr.state.history.length, 0);
});
