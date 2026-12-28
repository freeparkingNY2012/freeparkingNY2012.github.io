// DRIVE AMERICA — tests/benchmark.test.mjs
// Benchmark scene and frame-time measurement (SPEC §7.1.2.1, issue #324).
import { DA } from './_setup.mjs';

const B = DA.benchmark;

export const tests = [
  ['Benchmark: scenes include menu, world drive, and heavy scene', () => {
    const ids = B.BENCHMARK_SCENES.map((s) => s.id).sort();
    if (ids.join(',') !== 'heavyScene,menu,worldDrive') throw new Error('scene ids wrong: ' + ids.join(','));
  }],
  ['Benchmark: percentile interpolates correctly', () => {
    const sorted = [1, 2, 3, 4];
    if (B.percentile(sorted, 0) !== 1) throw new Error('p0 should be min');
    if (B.percentile(sorted, 100) !== 4) throw new Error('p100 should be max');
    if (B.percentile(sorted, 50) !== 2.5) throw new Error('p50 should be 2.5: ' + B.percentile(sorted, 50));
    if (B.percentile([10, 20, 30], 50) !== 20) throw new Error('p50 of 3 values should be the middle');
    if (B.percentile([], 50) !== 0) throw new Error('empty percentile should be 0');
  }],
  ['Benchmark: computeStats computes correct statistics', () => {
    const stats = B.computeStats([16, 16, 17, 16, 17]);
    if (stats.count !== 5) throw new Error('count wrong');
    if (stats.min !== 16 || stats.max !== 17) throw new Error('min/max wrong');
    if (Math.abs(stats.mean - 16.4) > 1e-9) throw new Error('mean wrong: ' + stats.mean);
    if (stats.median !== 16) throw new Error('median wrong: ' + stats.median);
    if (stats.p50 !== 16) throw new Error('p50 wrong');
    // p95 of [16,16,16,17,17] -> idx = 0.95*4 = 3.8 -> 17*0.2 + 17*0.8 = 17
    if (Math.abs(stats.p95 - 17) > 1e-9) throw new Error('p95 wrong: ' + stats.p95);
    if (stats.fps <= 0) throw new Error('fps should be positive');
  }],
  ['Benchmark: frame times are measured, not estimated', () => {
    const bench = B.createBenchmark();
    bench.start('worldDrive');
    // provide actual measured frame times
    bench.addFrameTime(10);
    bench.addFrameTime(20);
    bench.addFrameTime(30);
    const stats = bench.finish();
    // the stats must reflect the measured values exactly (not an estimate)
    if (stats.min !== 10 || stats.max !== 30) throw new Error('stats should reflect measured times: ' + stats.min + '-' + stats.max);
    if (stats.count !== 3) throw new Error('count should match measured samples');
  }],
  ['Benchmark: percentiles are computed from measured samples', () => {
    const bench = B.createBenchmark();
    bench.start('menu');
    for (let i = 0; i < 100; i++) bench.addFrameTime(i + 1); // 1..100 ms
    const stats = bench.finish();
    if (stats.count !== 100) throw new Error('count wrong');
    // p50 of 1..100 -> 50.5, p95 -> 95.05
    if (Math.abs(stats.p50 - 50.5) > 1e-6) throw new Error('p50 wrong: ' + stats.p50);
    if (Math.abs(stats.p95 - 95.05) > 1e-6) throw new Error('p95 wrong: ' + stats.p95);
    if (Math.abs(stats.p99 - 99.01) > 1e-6) throw new Error('p99 wrong: ' + stats.p99);
  }],
  ['Benchmark: runs complete without hanging (frame-count guard)', () => {
    const bench = B.createBenchmark({ maxFrames: 5 });
    bench.start('heavyScene');
    let recorded = 0;
    for (let i = 0; i < 1000; i++) {
      if (bench.addFrameTime(16)) recorded++;
    }
    if (recorded !== 5) throw new Error('should stop recording at maxFrames, recorded ' + recorded);
    if (bench.isRunning() !== false) throw new Error('run should auto-stop at the frame guard');
    const stats = bench.finish();
    if (stats.count !== 5) throw new Error('finished stats should have 5 samples: ' + stats.count);
  }],
  ['Benchmark: tick() measures frame deltas from a clock', () => {
    const bench = B.createBenchmark();
    bench.start('menu');
    bench.tick(1000); // baseline, no sample
    bench.tick(1016); // 16ms delta
    bench.tick(1032); // 16ms delta
    bench.tick(1049); // 17ms delta
    const stats = bench.finish();
    if (stats.count !== 3) throw new Error('tick should record 3 deltas, got ' + stats.count);
    if (stats.min !== 16 || stats.max !== 17) throw new Error('tick deltas wrong: ' + stats.min + '-' + stats.max);
  }],
  ['Benchmark: unknown scene raises on start', () => {
    const bench = B.createBenchmark();
    let threw = false;
    try { bench.start('nonexistent'); } catch (e) { threw = true; }
    if (!threw) throw new Error('unknown scene should throw');
  }],
  ['Benchmark: reset clears the run', () => {
    const bench = B.createBenchmark();
    bench.start('menu');
    bench.addFrameTime(16);
    bench.finish();
    bench.reset();
    if (bench.isRunning() !== false) throw new Error('reset should stop the run');
    if (bench.getStats().count !== 0) throw new Error('reset should clear samples');
  }],
  ['Benchmark: addFrameTime ignores invalid and non-running samples', () => {
    const bench = B.createBenchmark();
    if (bench.addFrameTime(16) !== false) throw new Error('should not record before start');
    bench.start('menu');
    if (bench.addFrameTime(NaN) !== true) throw new Error('NaN should be ignored but not stop the run');
    if (bench.addFrameTime(-5) !== true) throw new Error('negative should be ignored');
    if (bench.getStats().count !== 0) throw new Error('invalid samples should not be recorded');
    if (bench.addFrameTime(16) !== true) throw new Error('valid sample should record');
  }],
];
