"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadLod() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "lod.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "traffic";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

test("lod: update rate is full near and reduced far", () => {
  const DA = loadLod();
  const { updateRateForDistance } = DA.traffic_lod;
  assert.strictEqual(updateRateForDistance(0, "high"), 1.0);
  assert.strictEqual(updateRateForDistance(250, "high"), 1.0);
  // Beyond far distance: tier floor applies.
  const far = updateRateForDistance(1200, "high");
  assert.ok(far < 1.0, "far reduces rate: " + far);
  assert.ok(far >= 0.1);
  // Never below the configured minimum.
  const veryFar = updateRateForDistance(100000, "high");
  assert.strictEqual(veryFar, 0.1);
  // Negative distance is clamped to near.
  assert.strictEqual(updateRateForDistance(-50, "high"), 1.0);
});

test("lod: lower tiers reduce update rate further", () => {
  const DA = loadLod();
  const { updateRateForDistance } = DA.traffic_lod;
  const high = updateRateForDistance(1000, "high");
  const med = updateRateForDistance(1000, "medium");
  const low = updateRateForDistance(1000, "low");
  assert.ok(low < med, "low < medium: " + low + " vs " + med);
  assert.ok(med < high, "medium < high: " + med + " vs " + high);
});

test("lod: detail fraction scales with distance and tier", () => {
  const DA = loadLod();
  const { detailForDistance } = DA.traffic_lod;
  assert.strictEqual(detailForDistance(0, "high"), 1.0);
  assert.strictEqual(detailForDistance(250, "high"), 1.0);
  const farHigh = detailForDistance(1200, "high");
  assert.ok(farHigh <= 1.0 && farHigh >= 0);
  const farLow = detailForDistance(1200, "low");
  assert.ok(farLow < farHigh, "low tier detail lower: " + farLow + " vs " + farHigh);
  // Monotonic decrease in distance for high tier.
  const mid = detailForDistance(700, "high");
  assert.ok(mid >= farHigh && mid <= 1.0);
});

test("lod: population budget scales per tier", () => {
  const DA = loadLod();
  const { populationBudget } = DA.traffic_lod;
  const high = populationBudget("high");
  const med = populationBudget("medium");
  const low = populationBudget("low");
  assert.strictEqual(high, 120);
  assert.ok(med < high && med > 0, "medium: " + med);
  assert.ok(low < med && low > 0, "low: " + low);
  // Custom cap is respected.
  const custom = populationBudget("high", { maxPopulation: 60 });
  assert.strictEqual(custom, 60);
});

test("lod: shouldUpdate is deterministic per vehicle id", () => {
  const DA = loadLod();
  const { shouldUpdate } = DA.traffic_lod;
  const v = { id: 42 };
  const a = shouldUpdate(v, 800, "medium");
  const b = shouldUpdate(v, 800, "medium");
  assert.strictEqual(a, b);
  // Near vehicles always update.
  assert.strictEqual(shouldUpdate(v, 100, "low"), true);
  // Very far vehicles in the low tier may skip.
  const farLow = shouldUpdate(v, 10000, "low");
  assert.strictEqual(typeof farLow, "boolean");
});

test("lod: shouldUpdate uses the detail fraction probabilistically", () => {
  const DA = loadLod();
  const { shouldUpdate } = DA.traffic_lod;
  // At detail ~0.5, roughly half of many ids should pass.
  let pass = 0;
  const n = 500;
  for (let i = 0; i < n; i++) {
    if (shouldUpdate({ id: i }, 1000, "medium")) pass++;
  }
  const ratio = pass / n;
  assert.ok(ratio > 0.5 && ratio < 0.85, "ratio near detail fraction: " + ratio);
});

test("lod: evaluateFleet returns per-vehicle decisions", () => {
  const DA = loadLod();
  const { evaluateFleet } = DA.traffic_lod;
  const vehicles = [
    { id: 1, position: [0, 0, 0] },
    { id: 2, position: [500, 0, 0] },
    { id: 3, position: [2000, 0, 0] },
  ];
  const out = evaluateFleet(vehicles, [0, 0], "medium");
  assert.strictEqual(out.size, 3);
  assert.strictEqual(out.get(1).update, true, "near updates");
  assert.strictEqual(out.get(1).rate, 1.0);
  assert.ok(out.get(3).rate < 1.0, "far rate reduced");
  assert.ok(out.get(2).rate <= 1.0 && out.get(2).rate >= out.get(3).rate, "monotonic in distance");
  // Detail ordering.
  assert.ok(out.get(1).detail >= out.get(2).detail);
  assert.ok(out.get(2).detail >= out.get(3).detail);
});

test("lod: applyBudget keeps nearest vehicles within the cap", () => {
  const DA = loadLod();
  const { applyBudget } = DA.traffic_lod;
  const vehicles = [];
  for (let i = 0; i < 200; i++) {
    vehicles.push({ id: i, position: [i * 10, 0, 0] });
  }
  const kept = applyBudget(vehicles, [0, 0], "medium");
  assert.strictEqual(kept.length, DA.traffic_lod.populationBudget("medium"));
  // The kept set must be the nearest ones.
  const expected = new Set();
  for (let i = 0; i < kept.length; i++) expected.add(i);
  for (const v of kept) assert.ok(expected.has(v.id), "near vehicle kept: " + v.id);
});

test("lod: applyBudget passes through when under budget", () => {
  const DA = loadLod();
  const { applyBudget } = DA.traffic_lod;
  const vehicles = [{ id: 1, position: [0, 0, 0] }, { id: 2, position: [10, 0, 0] }];
  const kept = applyBudget(vehicles, [0, 0], "high");
  assert.strictEqual(kept.length, 2);
  assert.strictEqual(kept[0].id, 1);
});

test("lod: tierForBudget picks the highest fitting tier", () => {
  const DA = loadLod();
  const { tierForBudget, populationBudget } = DA.traffic_lod;
  assert.strictEqual(tierForBudget(120), "high");
  assert.strictEqual(tierForBudget(90), "medium");
  assert.strictEqual(tierForBudget(200), "low");
  // Sanity: the returned tier's budget covers the desired count.
  for (const desired of [1, 50, 90, 119, 120, 300]) {
    const tier = tierForBudget(desired);
    if (desired <= 120) {
      assert.ok(populationBudget(tier) >= desired, "budget covers " + desired + " in " + tier);
    }
  }
});

test("lod: custom near/far distances shift the transitions", () => {
  const DA = loadLod();
  const { updateRateForDistance } = DA.traffic_lod;
  const params = { nearDistance: 50, farDistance: 200 };
  assert.strictEqual(updateRateForDistance(10, "high", params), 1.0);
  assert.strictEqual(updateRateForDistance(300, "high", params), 0.1);
  // 100 is mid-range.
  const mid = updateRateForDistance(100, "high", params);
  assert.ok(mid < 1.0 && mid > 0.1);
});
