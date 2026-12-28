"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadAssists() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "vehicle", "assists.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "assists.js" });
  return DA.vehicle_assists;
}

function fakeSave(data) {
  return { load: () => data, save: (d) => { data = d; } };
}

test("assists: registry covers all toggles with types and defaults", () => {
  const mod = loadAssists();
  const keys = Object.keys(mod.ASSISTS);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(keys)),
    JSON.parse(JSON.stringify(["abs", "tractionControl", "stabilityControl", "steeringAssistance",
      "damageSeverity", "tireTemperature", "tireWear", "mechanicalFailures",
      "weatherInfluence", "fuelManagement"])));
  for (const key of keys) {
    const assist = mod.ASSISTS[key];
    assert.ok(assist.type === "boolean" || assist.type === "number");
    assert.ok(assist.default !== undefined);
    if (assist.type === "number") {
      assert.ok(assist.min <= assist.default && assist.default <= assist.max);
    }
  }
});

test("assists: each assist toggle changes its system's behavior", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  // ABS toggle changes the abs gate.
  assert.strictEqual(a.gates.abs(), true);
  a.toggle("abs");
  assert.strictEqual(a.gates.abs(), false, "ABS off changes braking behavior");
  // Traction control.
  a.toggle("tractionControl");
  assert.strictEqual(a.gates.tractionControl(), false);
  // Stability control.
  a.toggle("stabilityControl");
  assert.strictEqual(a.gates.stabilityControl(), false);
  // Mechanical failures.
  a.toggle("mechanicalFailures");
  assert.strictEqual(a.gates.mechanicalFailures(), true);
  // Tire temperature/wear.
  a.toggle("tireTemperature");
  assert.strictEqual(a.gates.tireTemperature(), false);
  a.toggle("tireWear");
  assert.strictEqual(a.gates.tireWear(), false);
  // Weather influence and fuel management.
  a.toggle("weatherInfluence");
  assert.strictEqual(a.gates.weatherInfluence(), false);
  a.toggle("fuelManagement");
  assert.strictEqual(a.gates.fuelManagement(), false);
});

test("assists: damage severity gate follows the severity value", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  assert.strictEqual(a.gates.damage(), true, "default severity active");
  a.set("damageSeverity", 0);
  assert.strictEqual(a.gates.damage(), false, "zero severity disables damage");
  a.set("damageSeverity", 0.5);
  assert.strictEqual(a.gates.damage(), true);
});

test("assists: steering assistance coefficient is exposed", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  assert.strictEqual(a.steeringCoefficient(), 0.2, "default");
  a.set("steeringAssistance", 0.5);
  assert.strictEqual(a.steeringCoefficient(), 0.5);
  a.set("steeringAssistance", 0);
  assert.strictEqual(a.steeringCoefficient(), 0, "off means no assistance");
});

test("assists: settings persist and restore", () => {
  const mod = loadAssists();
  const save = fakeSave(null);
  const a = mod.createAssists({ saveSystem: save });
  a.set("abs", false);
  a.set("steeringAssistance", 0.5);
  a.toggle("mechanicalFailures");
  assert.strictEqual(a.persist(), true);
  const data = save.load();
  assert.strictEqual(data.assists.abs, false);
  assert.strictEqual(data.assists.steeringAssistance, 0.5);
  assert.strictEqual(data.assists.mechanicalFailures, true);

  // A fresh instance restores the saved settings.
  const a2 = mod.createAssists({ saveSystem: save });
  assert.strictEqual(a2.restore(), true);
  assert.strictEqual(a2.get("abs"), false);
  assert.strictEqual(a2.get("steeringAssistance"), 0.5);
  assert.strictEqual(a2.get("mechanicalFailures"), true);
});

test("assists: restore preserves unsaved defaults for absent keys", () => {
  const mod = loadAssists();
  const save = fakeSave({ assists: { abs: false } });
  const a = mod.createAssists({ saveSystem: save });
  assert.strictEqual(a.restore(), true);
  assert.strictEqual(a.get("abs"), false);
  assert.strictEqual(a.get("tractionControl"), true, "absent keys keep defaults");
});

test("assists: invalid values are rejected and settings unchanged", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  assert.strictEqual(a.set("abs", "yes").ok, false);
  assert.strictEqual(a.get("abs"), true, "unchanged");
  assert.strictEqual(a.set("steeringAssistance", 2).ok, false);
  assert.strictEqual(a.set("steeringAssistance", -0.1).ok, false);
  assert.strictEqual(a.set("steeringAssistance", 0.5).ok, true);
  assert.strictEqual(a.set("nonexistent", true).ok, false);
  assert.strictEqual(a.toggle("steeringAssistance").ok, false, "toggle requires boolean");
});

test("assists: disabled assists do not affect the model when off", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  // Every gate reads false for its behavior when the assist is off.
  const boolKeys = ["abs", "tractionControl", "stabilityControl", "tireTemperature",
    "tireWear", "mechanicalFailures", "weatherInfluence", "fuelManagement"];
  for (const key of boolKeys) {
    a.set(key, false);
    assert.strictEqual(a.gates[key](), false, "gate off for " + key);
  }
  // And the params output reflects the off state for the sim.
  const params = a.params();
  for (const key of boolKeys) {
    assert.strictEqual(params[key], false);
  }
});

test("assists: params exposes the full assists block for the simulation", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  const params = a.params();
  assert.strictEqual(Object.keys(params).length, Object.keys(mod.ASSISTS).length);
  assert.strictEqual(params.abs, true);
  assert.strictEqual(params.steeringAssistance, 0.2);
});

test("assists: initial config from a profile seeds the settings", () => {
  const mod = loadAssists();
  const profileConfig = {
    abs: true, tractionControl: false, stabilityControl: false,
    steeringAssistance: 0, damageSeverity: 0.75,
    tireTemperature: true, tireWear: true, mechanicalFailures: false,
  };
  const a = mod.createAssists({ config: profileConfig });
  assert.strictEqual(a.get("tractionControl"), false);
  assert.strictEqual(a.get("steeringAssistance"), 0);
  assert.strictEqual(a.get("damageSeverity"), 0.75);
  // Assists not present in the profile config fall back to defaults.
  assert.strictEqual(a.get("weatherInfluence"), true);
  assert.strictEqual(a.get("fuelManagement"), true);
});

test("assists: isEnabled only answers for boolean assists", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  assert.strictEqual(a.isEnabled("abs"), true);
  assert.strictEqual(a.isEnabled("steeringAssistance"), null);
  assert.strictEqual(a.isEnabled("nonexistent"), null);
});

test("assists: reset returns all settings to registry defaults", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  a.set("abs", false);
  a.set("steeringAssistance", 0.9);
  a.reset();
  assert.strictEqual(a.get("abs"), true);
  assert.strictEqual(a.get("steeringAssistance"), 0.2);
  assert.strictEqual(a.state.history.length, 0);
});

test("assists: manager without saveSystem still configures", () => {
  const mod = loadAssists();
  const a = mod.createAssists({});
  assert.strictEqual(a.set("abs", false).ok, true);
  assert.strictEqual(a.persist(), false, "no save system");
  assert.strictEqual(a.restore(), false, "no save system");
});
