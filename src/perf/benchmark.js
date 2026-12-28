// Drive America — benchmark scene and frame-time measurement
// (task 7.1.2.1).
// Representative benchmark scenes (menu, world drive, heavy scene)
// and real frame-time measurement with percentile statistics.
// Frame times are measured from an injected clock — never estimated.
// No recommendations yet; measurement only. DOM-free.
DA.perf_benchmark = (function () {
  "use strict";

  // Benchmark scenes. Each scene describes how many frames to
  // measure and an optional frame-cost weight (relative workload).
  const SCENES = {
    menu: { id: "menu", name: "Menu", defaultFrames: 120, weight: 1 },
    worldDrive: { id: "worldDrive", name: "World drive", defaultFrames: 180, weight: 2 },
    heavyScene: { id: "heavyScene", name: "Heavy scene", defaultFrames: 180, weight: 4 },
  };

  const DEFAULTS = {
    defaultFrames: 120,
    warmupFrames: 10,
    maxFrames: 600,        // safety cap so runs cannot hang
  };

  // Compute the p-th percentile (0..100) of a sample list. Uses the
  // nearest-rank method. Pure.
  function percentile(samples, p) {
    const list = (samples || []).slice().sort((a, b) => a - b);
    if (list.length === 0) return 0;
    const rank = Math.ceil((p / 100) * list.length);
    const index = Math.max(0, Math.min(list.length - 1, rank - 1));
    return list[index];
  }

  // Summarize a sample list into frame-time statistics (milliseconds).
  function computeStats(samples) {
    const list = (samples || []).slice().sort((a, b) => a - b);
    if (list.length === 0) {
      return { count: 0, min: 0, max: 0, mean: 0, median: 0, p90: 0, p95: 0, p99: 0, fps: 0 };
    }
    const sum = list.reduce((s, v) => s + v, 0);
    const mean = sum / list.length;
    const min = list[0];
    const max = list[list.length - 1];
    // FPS from the mean frame time (harmonic mean would need all
    // samples; mean is the standard framerate estimate).
    const fps = mean > 0 ? 1000 / mean : 0;
    return {
      count: list.length,
      min,
      max,
      mean,
      median: percentile(list, 50),
      p90: percentile(list, 90),
      p95: percentile(list, 95),
      p99: percentile(list, 99),
      fps,
    };
  }

  // Create a benchmark runner. opts: { clock, sceneProvider, params }
  // clock: () => timestamp in milliseconds (e.g. performance.now).
  // sceneProvider: (sceneId) => optional async/sync work the scene
  // performs per frame; its return value is ignored — timing is
  // measured around it. When absent, frames are no-ops.
  function createBenchmark(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const clock = (opts && opts.clock) || null;
    const sceneProvider = (opts && opts.sceneProvider) || null;
    if (!clock || typeof clock !== "function") {
      throw new Error("createBenchmark requires a clock");
    }

    const state = {
      lastRun: null,
      sceneIds: Object.keys(SCENES),
    };

    // Run one benchmark scene. Returns the measurement record.
    // Never hangs: the frame count is capped at maxFrames.
    function run(sceneId, options) {
      const scene = SCENES[sceneId];
      if (!scene) throw new Error("unknown benchmark scene '" + sceneId + "'");
      const o = options || {};
      const frames = Math.max(1, Math.min(p.maxFrames, o.frames != null ? o.frames : scene.defaultFrames));
      const warmup = Math.min(frames, o.warmup != null ? o.warmup : p.warmupFrames);
      const samples = [];

      // Warmup frames: measured and discarded.
      for (let i = 0; i < warmup; i++) {
        performFrame(sceneId);
      }

      // Measured frames: each frame's time is the real clock delta
      // around the scene's frame work.
      for (let i = 0; i < frames; i++) {
        const start = clock();
        performFrame(sceneId);
        const elapsed = clock() - start;
        samples.push(elapsed);
      }

      const stats = computeStats(samples);
      const record = {
        scene: scene.id,
        sceneName: scene.name,
        frames: samples.length,
        warmup,
        samples: samples.slice(),
        stats,
      };
      state.lastRun = record;
      return record;
    }

    function performFrame(sceneId) {
      if (!sceneProvider) return;
      const work = sceneProvider(sceneId);
      if (work && typeof work.then === "function") {
        // Asynchronous scene work is awaited inside measureRun.
        throw new Error("sceneProvider must be synchronous in run(); use measureRun for async scenes");
      }
    }

    // Run a scene where the provider returns a promise per frame
    // (e.g. real render loops). Measures wall-clock time per frame.
    async function measureRun(sceneId, options) {
      const scene = SCENES[sceneId];
      if (!scene) throw new Error("unknown benchmark scene '" + sceneId + "'");
      const o = options || {};
      const frames = Math.max(1, Math.min(p.maxFrames, o.frames != null ? o.frames : scene.defaultFrames));
      const warmup = Math.min(frames, o.warmup != null ? o.warmup : p.warmupFrames);
      const samples = [];
      for (let i = 0; i < warmup; i++) {
        await sceneProvider(sceneId);
      }
      for (let i = 0; i < frames; i++) {
        const start = clock();
        await sceneProvider(sceneId);
        samples.push(clock() - start);
      }
      const stats = computeStats(samples);
      const record = {
        scene: scene.id,
        sceneName: scene.name,
        frames: samples.length,
        warmup,
        samples: samples.slice(),
        stats,
      };
      state.lastRun = record;
      return record;
    }

    // Measure a sequence of scenes in order.
    function runAll(sceneIds, options) {
      const ids = (sceneIds && sceneIds.length) ? sceneIds : state.sceneIds;
      const results = [];
      for (const id of ids) {
        if (!SCENES[id]) continue;
        results.push(run(id, options));
      }
      return results;
    }

    return {
      state,
      SCENES,
      run,
      measureRun,
      runAll,
      percentile,
      computeStats,
    };
  }

  return {
    SCENES,
    DEFAULTS,
    percentile,
    computeStats,
    createBenchmark,
  };
})();
