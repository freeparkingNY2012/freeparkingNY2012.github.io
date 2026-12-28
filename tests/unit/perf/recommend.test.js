"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadRecommend() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "perf", "recommend.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "recommend.js" });
  return DA.perf_recommend;
}

function fakeSave(data) {
  return { load: () => data, save: (d) => { data = d; } };
}

test("recommend: tier targets are defined for all tiers", () => {
  const mod = loadRecommend();
  for (const tier of ["low", "medium", "high"]) {
    assert.ok(mod.TIER_TARGETS[tier].maxFrameMs > 0, tier + " has a frame-time target");
  }
});

test("recommend: good measurements recommend the highest tier", () => {
  const mod = loadRecommend();
  const rec = mod.recommendTier({ p95: 15, mean: 15 });
  assert.strictEqual(rec.tier, "high");
  assert.strictEqual(rec.honest, true);
  assert.strictEqual(rec.targetFrameMs, mod.TIER_TARGETS.high.maxFrameMs);
});

test("recommend: mid measurements recommend medium", () => {
  const mod = loadRecommend();
  const rec = mod.recommendTier({ p95: 19, mean: 19 });
  assert.strictEqual(rec.tier, "medium", "p95 19 misses the 60fps target, meets 50fps");
  assert.strictEqual(rec.honest, true);
});

test("recommend: poor measurements fall back to low", () => {
  const mod = loadRecommend();
  // Meets no tier target (all exceed 33.3 ms): honest fallback.
  const rec = mod.recommendTier({ p95: 40, mean: 40 });
  assert.strictEqual(rec.tier, "low");
  assert.ok(/falling back/.test(rec.reason));
  // Poor but still within the low tier target: honest low.
  const rec2 = mod.recommendTier({ p95: 25, mean: 25 });
  assert.strictEqual(rec2.tier, "low");
  assert.strictEqual(rec2.honest, true);
});

test("recommend: no measurement never promises a tier", () => {
  const mod = loadRecommend();
  for (const stats of [null, undefined, {}, { p95: "x" }, { mean: 10 }]) {
    const rec = mod.recommendTier(stats);
    assert.strictEqual(rec.tier, null, "no tier promised without a measurement");
    assert.strictEqual(rec.honest, false);
    assert.strictEqual(rec.reason, "no-measurement");
  }
});

test("recommend: candidates restrict recommendation to viable tiers", () => {
  const mod = loadRecommend();
  const candidates = [
    { id: "high", viable: false },
    { id: "medium", viable: true },
    { id: "low", viable: true },
  ];
  // Good measurement, but high is not viable.
  const rec = mod.recommendTier({ p95: 15 }, candidates);
  assert.strictEqual(rec.tier, "medium", "skips non-viable high");
});

test("recommend: no viable candidates yields no tier", () => {
  const mod = loadRecommend();
  const rec = mod.recommendTier({ p95: 15 }, [{ id: "high", viable: false }]);
  assert.strictEqual(rec.tier, null);
  assert.strictEqual(rec.honest, false);
});

test("recommend: isHonest gates on real measurements", () => {
  const mod = loadRecommend();
  assert.strictEqual(mod.isHonest("high", { p95: 15 }).ok, true);
  assert.strictEqual(mod.isHonest("high", { p95: 20 }).ok, false);
  assert.strictEqual(mod.isHonest("high", {}).reason, "no-measurement");
  assert.strictEqual(mod.isHonest("bogus", { p95: 15 }).reason, "unknown-tier");
});

test("recommend: effective tier follows the recommendation", () => {
  const mod = loadRecommend();
  const rec = mod.createRecommender({});
  rec.recommend({ p95: 15 });
  const eff = rec.effective();
  assert.strictEqual(eff.tier, "high");
  assert.strictEqual(eff.source, "recommended");
});

test("recommend: manual override takes precedence over recommendations", () => {
  const mod = loadRecommend();
  const rec = mod.createRecommender({});
  rec.recommend({ p95: 15 });              // recommends high
  assert.strictEqual(rec.setOverride("low").ok, true);
  const eff = rec.effective();
  assert.strictEqual(eff.tier, "low", "override wins");
  assert.strictEqual(eff.source, "override");
  assert.strictEqual(rec.hasOverride(), true);
});

test("recommend: clearing the override restores the recommendation", () => {
  const mod = loadRecommend();
  const rec = mod.createRecommender({});
  rec.recommend({ p95: 15 });
  rec.setOverride("low");
  assert.strictEqual(rec.clearOverride(), true);
  assert.strictEqual(rec.hasOverride(), false);
  assert.strictEqual(rec.effective().tier, "high");
  assert.strictEqual(rec.clearOverride(), false, "no-op when absent");
});

test("recommend: unknown tiers are rejected for overrides", () => {
  const mod = loadRecommend();
  const rec = mod.createRecommender({});
  assert.strictEqual(rec.setOverride("ultra").ok, false);
  assert.strictEqual(rec.hasOverride(), false);
});

test("recommend: effective without recommendation or override is empty", () => {
  const mod = loadRecommend();
  const rec = mod.createRecommender({});
  const eff = rec.effective();
  assert.strictEqual(eff.tier, null);
  assert.strictEqual(eff.source, "none");
});

test("recommend: profile persists with source and override", () => {
  const mod = loadRecommend();
  const save = fakeSave(null);
  const rec = mod.createRecommender({ saveSystem: save });
  rec.recommend({ p95: 15 });
  rec.setOverride("medium");
  assert.strictEqual(rec.persist(), true);
  const data = save.load();
  assert.strictEqual(data.perf.tier, "medium");
  assert.strictEqual(data.perf.source, "override");
  assert.strictEqual(data.perf.override, "medium");
});

test("recommend: persisted profile restores with its override", () => {
  const mod = loadRecommend();
  const save = fakeSave({ perf: { tier: "medium", source: "override", override: "medium" } });
  const rec = mod.createRecommender({ saveSystem: save });
  assert.strictEqual(rec.restore(), true);
  assert.strictEqual(rec.hasOverride(), true);
  assert.strictEqual(rec.effective().tier, "medium");
  assert.strictEqual(rec.effective().source, "override");
});

test("recommend: persisted recommended tier restores without override", () => {
  const mod = loadRecommend();
  const save = fakeSave({ perf: { tier: "high", source: "recommended", override: null } });
  const rec = mod.createRecommender({ saveSystem: save });
  assert.strictEqual(rec.restore(), true);
  assert.strictEqual(rec.hasOverride(), false);
  assert.strictEqual(rec.effective().tier, "high");
  assert.strictEqual(rec.effective().source, "recommended");
});

test("recommend: restore without save data keeps current state", () => {
  const mod = loadRecommend();
  const rec = mod.createRecommender({ saveSystem: fakeSave(null) });
  assert.strictEqual(rec.restore(), false);
  assert.strictEqual(rec.effective().source, "none");
});

test("recommend: restore ignores malformed or unknown tiers", () => {
  const mod = loadRecommend();
  const save = fakeSave({ perf: { tier: "ultra", override: "ultra" } });
  const rec = mod.createRecommender({ saveSystem: save });
  assert.strictEqual(rec.restore(), true);
  assert.strictEqual(rec.hasOverride(), false, "unknown override ignored");
  assert.strictEqual(rec.effective().tier, null);
});

test("recommend: reset clears override and recommendation", () => {
  const mod = loadRecommend();
  const rec = mod.createRecommender({ saveSystem: fakeSave(null) });
  rec.recommend({ p95: 15 });
  rec.setOverride("low");
  rec.reset();
  assert.strictEqual(rec.hasOverride(), false);
  assert.strictEqual(rec.state.recommendation, null);
  assert.strictEqual(rec.effective().source, "none");
});

test("recommend: recommender without saveSystem still recommends and overrides", () => {
  const mod = loadRecommend();
  const rec = mod.createRecommender({});
  assert.strictEqual(rec.recommend({ p95: 15 }).tier, "high");
  assert.strictEqual(rec.setOverride("low").ok, true);
  assert.strictEqual(rec.persist(), false);
  assert.strictEqual(rec.restore(), false);
});
