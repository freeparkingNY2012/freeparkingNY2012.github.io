// DRIVE AMERICA — perf/benchmark.js
// Benchmark scene and frame-time measurement (SPEC §7.1.2.1, issue #324).
// Representative benchmark scenes (menu, world drive, heavy scene) and
// frame-time measurement with percentiles. DOM-free.
//
// Non-goal: no recommendations yet — measurement only.
//
// Frame times are MEASURED (collected from actual frame deltas), not estimated.
// Percentiles are computed from the measured samples. A max-frame guard ensures
// runs complete without hanging.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.benchmark = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Representative benchmark scenes.
  const BENCHMARK_SCENES = [
    { id: 'menu', name: 'Menu', description: 'Static UI screen, minimal load' },
    { id: 'worldDrive', name: 'World drive', description: 'Open-world driving with chunks and traffic' },
    { id: 'heavyScene', name: 'Heavy scene', description: 'Maximum draw load: dense traffic, full post-processing' },
  ];

  // Compute the p-th percentile (0..100) of a SORTED array using linear
  // interpolation between closest ranks.
  function percentile(sorted, p) {
    const n = sorted.length;
    if (n === 0) return 0;
    if (n === 1) return sorted[0];
    const idx = (p / 100) * (n - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    const frac = idx - lo;
    return sorted[lo] * (1 - frac) + sorted[hi] * frac;
  }

  // Compute statistics over a collection of frame times (ms). Pure function.
  function computeStats(frameTimes) {
    const times = (frameTimes || []).slice().sort((a, b) => a - b);
    const n = times.length;
    if (n === 0) {
      return { count: 0, min: 0, max: 0, mean: 0, median: 0, p50: 0, p90: 0, p95: 0, p99: 0, fps: 0, fpsP95: 0 };
    }
    const sum = times.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const p50 = percentile(times, 50);
    const p90 = percentile(times, 90);
    const p95 = percentile(times, 95);
    const p99 = percentile(times, 99);
    return {
      count: n,
      min: times[0],
      max: times[n - 1],
      mean: mean,
      median: p50,
      p50: p50,
      p90: p90,
      p95: p95,
      p99: p99,
      fps: mean > 0 ? 1000 / mean : 0,
      fpsP95: p95 > 0 ? 1000 / p95 : 0,
    };
  }

  // Create a benchmark runner. options = { maxFrames } (run guard).
  function createBenchmark(options) {
    options = options || {};
    const maxFrames = Math.max(1, Math.floor(Number(options.maxFrames) || 600));
    const sceneIds = BENCHMARK_SCENES.map((s) => s.id);

    let running = false;
    let scene = null;
    let samples = [];
    let lastTick = null;
    let finishedStats = null;

    function start(sceneId) {
      if (sceneId != null && sceneIds.indexOf(sceneId) < 0) {
        throw new Error('unknown benchmark scene: ' + sceneId);
      }
      scene = sceneId || sceneIds[0];
      samples = [];
      lastTick = null;
      finishedStats = null;
      running = true;
      return scene;
    }

    // Record a measured frame time (ms). Ignored when not running or after the
    // frame-count guard is reached (prevents hanging).
    function addFrameTime(ms) {
      if (!running) return false;
      if (samples.length >= maxFrames) { running = false; return false; }
      const v = Number(ms);
      if (Number.isFinite(v) && v >= 0) samples.push(v);
      return true;
    }

    // Convenience: measure a frame delta from a clock value (ms). The first
    // tick establishes the baseline and does not produce a sample.
    function tick(nowMs) {
      if (!running) return false;
      const v = Number(nowMs);
      if (!Number.isFinite(v)) return false;
      if (lastTick == null) { lastTick = v; return false; }
      const delta = v - lastTick;
      lastTick = v;
      if (delta >= 0) addFrameTime(delta);
      return true;
    }

    function finish() {
      running = false;
      finishedStats = computeStats(samples);
      return finishedStats;
    }

    function getStats() {
      if (finishedStats) return finishedStats;
      return computeStats(samples);
    }

    function getScene() { return scene; }
    function isRunning() { return running; }

    function reset() {
      running = false;
      scene = null;
      samples = [];
      lastTick = null;
      finishedStats = null;
    }

    return {
      start: start,
      addFrameTime: addFrameTime,
      tick: tick,
      finish: finish,
      getStats: getStats,
      getScene: getScene,
      isRunning: isRunning,
      reset: reset,
      get maxFrames() { return maxFrames; },
    };
  }

  return {
    BENCHMARK_SCENES: BENCHMARK_SCENES,
    percentile: percentile,
    computeStats: computeStats,
    createBenchmark: createBenchmark,
  };
});
