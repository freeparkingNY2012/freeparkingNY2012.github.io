"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadRng() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "core", "rng.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "rng.js" });
  return DA.rng;
}

test("rng: same seed produces identical sequences across runs", () => {
  const rng = loadRng();
  const a = rng.create(12345);
  const b = rng.create(12345);
  const seqA = [];
  const seqB = [];
  for (let i = 0; i < 1000; i++) {
    seqA.push(a.next());
    seqB.push(b.next());
  }
  assert.deepStrictEqual(seqA, seqB);
});

test("rng: different seeds produce different sequences", () => {
  const rng = loadRng();
  const a = rng.create(1);
  const b = rng.create(2);
  let diff = false;
  for (let i = 0; i < 100; i++) {
    if (a.next() !== b.next()) { diff = true; break; }
  }
  assert.ok(diff);
});

test("rng: range helpers stay within bounds and are uniform-ish", () => {
  const rng = loadRng();
  const r = rng.create(999);
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < 10000; i++) {
    const v = r.range(5, 10);
    if (v < min) min = v;
    if (v > max) max = v;
    assert.ok(v >= 5 && v < 10, "range value out of bounds: " + v);
  }
  // Uniformity sanity: both ends of the range must be reached.
  assert.ok(min < 5.1 && max > 9.9);
  for (let i = 0; i < 1000; i++) {
    const n = r.rangeInt(1, 6);
    assert.ok(n >= 1 && n <= 6);
  }
});

test("rng: streams derived from one seed do not repeat the parent stream", () => {
  const rng = loadRng();
  const parent = rng.create(777);
  const child = rng.stream(777, "roads");
  const other = rng.stream(777, "vegetation");
  let sameAsParent = true;
  let sameAsOther = true;
  for (let i = 0; i < 500; i++) {
    const p = parent.next();
    if (child.next() === p) { sameAsParent = false; break; }
  }
  for (let i = 0; i < 500; i++) {
    if (child.next() === other.next()) { sameAsOther = false; break; }
  }
  assert.ok(sameAsParent, "child stream must differ from parent");
  assert.ok(sameAsOther, "distinct named streams must differ");
});

test("rng: streams are deterministic for the same seed and name", () => {
  const rng = loadRng();
  const a = rng.stream(42, "terrain");
  const b = rng.stream(42, "terrain");
  for (let i = 0; i < 200; i++) assert.strictEqual(a.next(), b.next());
});

test("rng: gaussian is bounded and centered", () => {
  const rng = loadRng();
  const r = rng.create(5);
  let sum = 0;
  for (let i = 0; i < 2000; i++) sum += r.nextGaussian(10, 2);
  const mean = sum / 2000;
  assert.ok(Math.abs(mean - 10) < 0.15, "gaussian mean off: " + mean);
});
