"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function eq(actual, expected) {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)));
}

function loadSave() {
  const DA = {};
  const sandbox = { DA, Math, console, JSON, Date, localStorage: undefined };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "core", "save.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "save.js" });
  return DA.save;
}

test("save: round-trip preserves values", () => {
  const save = loadSave();
  const backend = save.memoryBackend();
  const sys = new save.SaveSystem(backend);
  const data = { seed: 1234, vehicle: "muscle1", position: [10, 2, 30] };
  sys.save(data);
  const res = sys.load();
  assert.strictEqual(res.corrupt, false);
  eq(res.data, data);
});

test("save: missing storage returns null", () => {
  const save = loadSave();
  const sys = new save.SaveSystem(save.memoryBackend());
  assert.strictEqual(sys.load(), null);
});

test("save: corrupt payload falls back without throwing", () => {
  const save = loadSave();
  const backend = save.memoryBackend();
  backend.setItem("driveamerica.save", "{not json");
  const sys = new save.SaveSystem(backend);
  const res = sys.load();
  assert.strictEqual(res.corrupt, true);
  assert.strictEqual(res.data, null);
});

test("save: schema migration runs", () => {
  const save = loadSave();
  const backend = save.memoryBackend();
  // Simulate an older schema version.
  backend.setItem("driveamerica.save", JSON.stringify({ schema: 0, data: { old: true } }));
  const sys = new save.SaveSystem(backend);
  sys.registerMigration(0, (d) => Object.assign({}, d, { migrated: true }));
  const res = sys.load();
  assert.strictEqual(res.corrupt, false);
  assert.strictEqual(res.data.old, true);
  assert.strictEqual(res.data.migrated, true);
});

test("save: unsupported schema is reported as corrupt", () => {
  const save = loadSave();
  const backend = save.memoryBackend();
  backend.setItem("driveamerica.save", JSON.stringify({ schema: 99, data: {} }));
  const sys = new save.SaveSystem(backend);
  const res = sys.load();
  assert.strictEqual(res.corrupt, true);
});

test("save: clear removes the payload", () => {
  const save = loadSave();
  const backend = save.memoryBackend();
  const sys = new save.SaveSystem(backend);
  sys.save({ a: 1 });
  sys.clear();
  assert.strictEqual(sys.load(), null);
});
