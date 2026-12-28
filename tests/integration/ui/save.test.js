"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadSave() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "save.js", "ui_save.js"]) {
    let dir = "ui";
    let actual = f;
    if (f === "math.js") { dir = "core"; }
    else if (f === "save.js") { dir = "core"; }
    else if (f === "ui_save.js") { dir = "ui"; actual = "save.js"; }
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, actual), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return { DA, uiSave: DA.ui_save };
}

// In-memory SaveSystem backend (mirrors src/core/save.js behavior).
function makeSaveSystem() {
  const { DA } = loadSave();
  const store = new Map();
  const backend = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  };
  const SaveSystem = DA.coreSave ? DA.coreSave.SaveSystem : null;
  // The core save module registers itself as DA.save in this loader.
  return { backend, store };
}

// Load core save + ui save together to get the real SaveSystem class.
function loadFull() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "save.js", "ui_save.js"]) {
    let dir = "ui";
    let actual = f;
    if (f === "math.js") { dir = "core"; }
    else if (f === "save.js") { dir = "core"; }
    else if (f === "ui_save.js") { dir = "ui"; actual = "save.js"; }
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, actual), "utf8"), sandbox, { filename: f });
  }
  return DA;
}

function fakeSession(seed, overrides) {
  return Object.assign({
    seed: seed,
    spawn: { nodeId: 7, position: [100, 0, 200], heading: 1.5, roadClass: "arterial" },
    simTime: 300,
  }, overrides || {});
}

function fakeVehicle(id) {
  return { id: id };
}

test("save: session saves and resumes to the same world state", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  const { uiSave } = { uiSave: DA.ui_save };
  const mgr = uiSave.createSaveManager({ saveSystem });
  const session = fakeSession(999);
  const vehicle = fakeVehicle(3);
  const r = mgr.save(session, vehicle);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(mgr.hasSavedSession(), true);

  // A fresh manager resumes to the identical state.
  const mgr2 = uiSave.createSaveManager({ saveSystem });
  const resumed = mgr2.resume();
  assert.ok(resumed, "resume succeeds");
  assert.strictEqual(resumed.seed, 999);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(resumed.position)), [100, 0, 200]);
  assert.strictEqual(resumed.heading, 1.5);
  assert.strictEqual(resumed.roadClass, "arterial");
  assert.strictEqual(resumed.simTime, 300);
  assert.strictEqual(resumed.vehicleId, 3);
});

test("save: resume callback fires with the session", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  let resumed = null;
  const mgr = DA.ui_save.createSaveManager({
    saveSystem,
    onResume: (s) => { resumed = s; },
  });
  mgr.save(fakeSession(123), fakeVehicle(1));
  const out = mgr.resume();
  assert.ok(resumed, "callback fired");
  assert.strictEqual(resumed.seed, 123);
  assert.ok(out);
});

test("save: corrupt saves degrade gracefully", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  // Corrupt the raw payload.
  const mgr0 = DA.ui_save.createSaveManager({ saveSystem });
  mgr0.save(fakeSession(1), fakeVehicle(1));
  store.set(saveSystem._key, "{not json");

  const mgr = DA.ui_save.createSaveManager({ saveSystem });
  const result = mgr.load();
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.reason, "corrupt");
  assert.strictEqual(mgr.resume(), null);
  assert.strictEqual(mgr.hasSavedSession(), false);
});

test("save: saves persist alongside other save data", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  // Pre-existing save data (e.g. garage selection).
  saveSystem.save({ garage: { selectedVehicleId: "sport" } });
  const mgr = DA.ui_save.createSaveManager({ saveSystem });
  mgr.save(fakeSession(7), fakeVehicle(2));
  const data = saveSystem.load().data;
  assert.strictEqual(data.garage.selectedVehicleId, "sport", "other data kept");
  assert.ok(data.session, "session saved");
});

test("save: clearSession removes the session but keeps other data", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  saveSystem.save({ garage: { selectedVehicleId: "sport" } });
  const mgr = DA.ui_save.createSaveManager({ saveSystem });
  mgr.save(fakeSession(7), fakeVehicle(2));
  const r = mgr.clearSession();
  assert.strictEqual(r.ok, true);
  const data = saveSystem.load().data;
  assert.strictEqual(data.session, undefined, "session removed");
  assert.strictEqual(data.garage.selectedVehicleId, "sport", "other data kept");
  assert.strictEqual(mgr.hasSavedSession(), false);
});

test("save: schema migrations preserve data (v1 -> v2)", () => {
  const DA = loadFull();
  // A v1 payload lacks simTime/heading.
  const v1 = {
    schema: 1,
    seed: 55,
    position: [40, 0, 80],
    vehicleId: 2,
  };
  const migrated = DA.ui_save.migrateSession(v1);
  assert.ok(migrated, "migration applied");
  assert.strictEqual(migrated.schema, 2);
  assert.strictEqual(migrated.seed, 55);
  assert.strictEqual(migrated.simTime, 0);
  assert.strictEqual(migrated.heading, 0);
});

test("save: v1 saves resume through migration", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  // Write a raw v1 payload through the backend directly.
  const v1 = {
    schema: 1,
    seed: 88,
    position: [10, 0, 20],
    vehicleId: 1,
  };
  saveSystem.save({ session: v1 });
  const mgr = DA.ui_save.createSaveManager({ saveSystem });
  const result = mgr.load();
  assert.strictEqual(result.ok, true, "v1 save loads via migration");
  assert.strictEqual(result.session.seed, 88);
  assert.strictEqual(result.session.simTime, 0);
});

test("save: unsupported future schemas fail safely", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  saveSystem.save({ session: { schema: 99, seed: 1, position: [0, 0, 0], vehicleId: 1 } });
  const mgr = DA.ui_save.createSaveManager({ saveSystem });
  const result = mgr.load();
  // The core save system stops at SCHEMA_VERSION 1 with no migration
  // registered for 99; the payload never reaches our migration table.
  assert.strictEqual(result.ok, false);
  assert.strictEqual(mgr.resume(), null);
});

test("save: invalid session payloads are rejected at save time", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  const mgr = DA.ui_save.createSaveManager({ saveSystem });
  // Missing vehicle (requireVehicle defaults true).
  const r = mgr.save(fakeSession(1), null);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "missing-vehicle");
  assert.strictEqual(mgr.hasSavedSession(), false);
});

test("save: buildSessionPayload captures the session state", () => {
  const DA = loadFull();
  const payload = DA.ui_save.buildSessionPayload(fakeSession(4242), fakeVehicle(9));
  assert.strictEqual(payload.schema, DA.ui_save.SESSION_SCHEMA);
  assert.strictEqual(payload.seed, 4242);
  assert.strictEqual(payload.simTime, 300);
  assert.strictEqual(payload.vehicleId, 9);
  const valid = DA.ui_save.validateSession(payload);
  assert.strictEqual(valid.ok, true);
});

test("save: validateSession rejects malformed payloads", () => {
  const DA = loadFull();
  assert.strictEqual(DA.ui_save.validateSession(null).ok, false);
  assert.strictEqual(DA.ui_save.validateSession({ seed: -1, position: [0, 0, 0] }).reason, "bad-seed");
  assert.strictEqual(DA.ui_save.validateSession({ seed: 1, position: "x" }).reason, "bad-position");
  assert.strictEqual(DA.ui_save.validateSession({ seed: 1, position: [0, 0] }).reason, "bad-position");
});

test("save: save/resume round-trip is repeatable", () => {
  const DA = loadFull();
  const store = new Map();
  const saveSystem = new DA.save.SaveSystem({
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, v); },
    removeItem: (k) => { store.delete(k); },
  });
  for (let i = 0; i < 3; i++) {
    const mgr = DA.ui_save.createSaveManager({ saveSystem });
    mgr.save(fakeSession(1000 + i), fakeVehicle(i));
    const resumed = mgr.resume();
    assert.strictEqual(resumed.seed, 1000 + i);
    assert.strictEqual(resumed.vehicleId, i);
  }
});
