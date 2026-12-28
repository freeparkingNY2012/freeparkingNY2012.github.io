"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadBenchmark() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "perf", "benchmark.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "benchmark.js" });
  return DA.perf_benchmark;
}

// A deterministic clock: each call advances by `step` ms.
function fakeClock(step) {
  let now = 0;
  return () => { now += step; return now; };
}

test("benchmark: percentiles use the nearest-rank method", () => {
  const mod = loadBenchmark();
  const samples = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  assert.strictEqual(mod.percentile(samples, 50), 50);
  assert.strictEqual(mod.percentile(samples, 90), 90);
  // Nearest-rank: rank = ceil(p/100 * n); for n=10, p95/p99 rank to 10.
  assert.strictEqual(mod.percentile(samples, 95), 100);
  assert.strictEqual(mod.percentile(samples, 99), 100);
  assert.strictEqual(mod.percentile(samples, 100), 100);
  assert.strictEqual(mod.percentile(samples, 0), 10);
  // Unsorted input is handled.
  assert.strictEqual(mod.percentile([50, 10, 40, 20, 30], 50), 30);
  // Empty input.
  assert.strictEqual(mod.percentile([], 90), 0);
});

test("benchmark: stats summarize the sample set", () => {
  const mod = loadBenchmark();
  const stats = mod.computeStats([10, 20, 30, 40, 50]);
  assert.strictEqual(stats.count, 5);
  assert.strictEqual(stats.min, 10);
  assert.strictEqual(stats.max, 50);
  assert.strictEqual(stats.mean, 30);
  assert.strictEqual(stats.median, 30);
  assert.strictEqual(stats.p90, 50);
  // FPS derives from the mean frame time.
  assert.ok(Math.abs(stats.fps - 1000 / 30) < 1e-9);
});

test("benchmark: empty stats degrade safely", () => {
  const mod = loadBenchmark();
  const stats = mod.computeStats([]);
  assert.strictEqual(stats.count, 0);
  assert.strictEqual(stats.fps, 0);
});

test("benchmark: scenes are defined", () => {
  const mod = loadBenchmark();
  for (const id of ["menu", "worldDrive", "heavyScene"]) {
    const scene = mod.SCENES[id];
    assert.ok(scene, "scene exists: " + id);
    assert.strictEqual(scene.id, id);
    assert.ok(scene.defaultFrames > 0);
    assert.ok(scene.weight >= 1);
  }
});

test("benchmark: frame times are measured from the clock, not estimated", () => {
  const mod = loadBenchmark();
  // Clock advances 8 ms per call; each frame costs two clock reads
  // (start + end), so each measured frame is exactly 16 ms.
  const clock = fakeClock(8);
  const bench = mod.createBenchmark({ clock });
  const record = bench.run("menu", { frames: 20, warmup: 0 });
  assert.strictEqual(record.frames, 20);
  // One clock step per call; each frame is start+end reads = one step.
  assert.strictEqual(record.stats.min, 8);
  assert.strictEqual(record.stats.max, 8);
  assert.strictEqual(record.stats.mean, 8);
  for (const sample of record.samples) assert.strictEqual(sample, 8);
});

test("benchmark: warmup frames are excluded from the measurement", () => {
  const mod = loadBenchmark();
  // Warmup frames perform no clock reads, so every sample belongs to
  // a measured frame.
  const clock = fakeClock(8);
  const bench = mod.createBenchmark({ clock });
  const record = bench.run("menu", { frames: 10, warmup: 2 });
  assert.strictEqual(record.warmup, 2);
  assert.strictEqual(record.frames, 10, "warmup frames not measured");
  assert.strictEqual(record.samples.length, 10);
  for (const sample of record.samples) assert.strictEqual(sample, 8);
});

test("benchmark: scene work is driven through the provider", () => {
  const mod = loadBenchmark();
  const clock = fakeClock(8);
  const calls = [];
  const bench = mod.createBenchmark({
    clock,
    sceneProvider: (sceneId) => { calls.push(sceneId); },
  });
  bench.run("worldDrive", { frames: 5, warmup: 1 });
  // 1 warmup + 5 measured frames, all for the requested scene.
  assert.strictEqual(calls.length, 6);
  for (const id of calls) assert.strictEqual(id, "worldDrive");
});

test("benchmark: provider frame work is timed around its execution", () => {
  const mod = loadBenchmark();
  let now = 0;
  const clock = () => { now += 4; return now; };
  let work = 0;
  const bench = mod.createBenchmark({
    clock,
    sceneProvider: () => { work += 1; },
  });
  const record = bench.run("menu", { frames: 5, warmup: 0 });
  assert.strictEqual(work, 5);
  assert.strictEqual(record.stats.mean, 4, "measured around the work");
});

test("benchmark: unknown scenes are rejected", () => {
  const mod = loadBenchmark();
  const bench = mod.createBenchmark({ clock: fakeClock(1) });
  assert.throws(() => bench.run("nonexistent"), /unknown benchmark scene/);
});

test("benchmark: missing clock is a construction error", () => {
  const mod = loadBenchmark();
  assert.throws(() => mod.createBenchmark({}), /requires a clock/);
});

test("benchmark: frame counts are capped so runs cannot hang", () => {
  const mod = loadBenchmark();
  let calls = 0;
  const bench = mod.createBenchmark({
    clock: fakeClock(1),
    sceneProvider: () => { calls += 1; },
  });
  const record = bench.run("heavyScene", { frames: 100000 });
  assert.ok(record.frames <= mod.DEFAULTS.maxFrames, "frames capped");
  assert.ok(calls <= mod.DEFAULTS.maxFrames * 2, "work capped");
});

test("benchmark: runAll measures every scene", () => {
  const mod = loadBenchmark();
  const bench = mod.createBenchmark({ clock: fakeClock(8) });
  const results = bench.runAll(null, { frames: 10, warmup: 0 });
  assert.strictEqual(results.length, 3);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(results.map((r) => r.scene))),
    JSON.parse(JSON.stringify(["menu", "worldDrive", "heavyScene"])));
  for (const r of results) assert.strictEqual(r.stats.mean, 8);
});

test("benchmark: measureRun handles async scene work", async () => {
  const mod = loadBenchmark();
  const clock = fakeClock(8);
  const bench = mod.createBenchmark({
    clock,
    sceneProvider: () => Promise.resolve(),
  });
  const record = await bench.measureRun("menu", { frames: 10, warmup: 2 });
  assert.strictEqual(record.frames, 10);
  assert.strictEqual(record.stats.mean, 8);
});

test("benchmark: sync run rejects async providers with a clear error", () => {
  const mod = loadBenchmark();
  const bench = mod.createBenchmark({
    clock: fakeClock(8),
    sceneProvider: () => Promise.resolve(),
  });
  assert.throws(() => bench.run("menu", { frames: 2, warmup: 0 }), /measureRun/);
});

test("benchmark: lastRun records the most recent measurement", () => {
  const mod = loadBenchmark();
  const bench = mod.createBenchmark({ clock: fakeClock(8) });
  bench.run("menu", { frames: 5, warmup: 0 });
  assert.strictEqual(bench.state.lastRun.scene, "menu");
  bench.run("heavyScene", { frames: 5, warmup: 0 });
  assert.strictEqual(bench.state.lastRun.scene, "heavyScene");
});
