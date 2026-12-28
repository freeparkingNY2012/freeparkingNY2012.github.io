"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadStreaming() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "streaming.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "world";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA.streaming;
}

test("streaming: loads the full neighborhood around the player", () => {
  const mod = loadStreaming();
  const s = mod.create(64, 2);
  const res = s.update(0, 0, 0, 0);
  assert.strictEqual(res.toLoad.length, 25, "3x3 radius-2 neighborhood = 25 chunks (5x5)");
  assert.strictEqual(res.toUnload.length, 0);
  assert.strictEqual(s.active.size, 25);
});

test("streaming: unloads chunks that leave the neighborhood", () => {
  const mod = loadStreaming();
  const s = mod.create(64, 2);
  s.update(0, 0, 0, 0);
  // Move far away.
  const res = s.update(64 * 5, 0, 0, 0);
  assert.ok(res.toUnload.length > 0, "chunks must be unloaded when leaving");
  assert.ok(res.toLoad.length > 0);
  for (const [cx, cy] of res.toUnload) {
    assert.ok(!s.active.has(cx + "," + cy), "unloaded chunk must be removed");
  }
});

test("streaming: predictive loading prefetches ahead of travel", () => {
  const mod = loadStreaming();
  const s = mod.create(64, 1);
  const base = s.neighborhood(0, 0);
  const predicted = s.predictiveNeighborhood(0, 0, 1, 0); // moving +x
  const baseKeys = new Set(base.map((c) => c[0] + "," + c[1]));
  assert.ok(predicted.length > base.length, "prediction must add chunks");
  for (const c of predicted) {
    if (!baseKeys.has(c[0] + "," + c[1])) {
      // Extra chunks must be in the travel direction (+x).
      assert.ok(c[0] > 0, "predictive chunk must lie ahead: " + c);
    }
  }
});

test("streaming: no stationary vehicle triggers predictive extras", () => {
  const mod = loadStreaming();
  const s = mod.create(64, 2);
  const res = s.update(100, 100, 0, 0);
  assert.strictEqual(res.toLoad.length, 25);
});

test("streaming: toLoad and toUnload are disjoint", () => {
  const mod = loadStreaming();
  const s = mod.create(64, 2);
  s.update(0, 0, 0, 0);
  const res = s.update(64 * 2, 64 * 2, 64, 64);
  const loadKeys = new Set(res.toLoad.map((c) => c[0] + "," + c[1]));
  const unloadKeys = new Set(res.toUnload.map((c) => c[0] + "," + c[1]));
  for (const k of loadKeys) assert.ok(!unloadKeys.has(k), "chunk in both load and unload: " + k);
});

test("streaming: external active set is updated authoritatively", () => {
  const mod = loadStreaming();
  const s = mod.create(64, 1);
  const external = new Set();
  s.update(0, 0, 0, 0, external);
  assert.strictEqual(external.size, 9);
  s.update(64 * 3, 0, 0, 0, external);
  for (const k of ["0,0", "1,0", "-1,0"]) {
    assert.ok(!external.has(k), "external set must drop distant chunks");
  }
});

test("streaming: clear resets the active set", () => {
  const mod = loadStreaming();
  const s = mod.create(64, 2);
  s.update(0, 0, 0, 0);
  assert.ok(s.active.size > 0);
  s.clear();
  assert.strictEqual(s.active.size, 0);
});
