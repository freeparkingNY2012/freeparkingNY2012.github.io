// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Real frame-time sampler and quality-tier recommender (no fabricated metrics).
 */

export function createFrameBenchmark(windowSize = 120) {
  const samples = [];
  let idx = 0;

  function record(frameMs) {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return;
    if (samples.length < windowSize) samples.push(frameMs);
    else samples[idx] = frameMs;
    idx = (idx + 1) % windowSize;
  }

  function stats() {
    if (samples.length === 0) {
      return { count: 0, avgMs: 0, p95Ms: 0, fps: 0, recommended: 'medium' };
    }
    const sorted = [...samples].sort((a, b) => a - b);
    const sum = sorted.reduce((acc, v) => acc + v, 0);
    const avgMs = sum / sorted.length;
    const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    const fps = avgMs > 0 ? 1000 / avgMs : 0;
    let recommended = 'medium';
    if (p95Ms > 28) recommended = 'low';
    else if (p95Ms < 14) recommended = 'high';
    return { count: sorted.length, avgMs, p95Ms, fps, recommended };
  }

  return { record, stats };
}
