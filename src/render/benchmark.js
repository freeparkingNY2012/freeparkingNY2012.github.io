/**
 * Repeatable frame-time benchmark analyzer and quality target recommender.
 * Requirements: SPEC §11 (Automated performance configuration), §14 (Performance tiers)
 * Pure DOM-free module.
 */

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

export function analyzeFrameTimes(frameTimesMs = [], targetFps = 60) {
  const samples = frameTimesMs.filter((v) => Number.isFinite(v) && v > 0);
  if (samples.length === 0) {
    return { sampleCount: 0, avgMs: 0, avgFps: 0, p95Ms: 0, p99Ms: 0, jankRatio: 0, meetsTarget: false };
  }
  const sum = samples.reduce((acc, v) => acc + v, 0);
  const avgMs = sum / samples.length;
  const avgFps = 1000 / avgMs;
  const sorted = [...samples].sort((a, b) => a - b);
  const p95Ms = percentile(sorted, 95);
  const p99Ms = percentile(sorted, 99);
  const budgetMs = 1000 / Math.max(1, targetFps);
  const jankCount = samples.filter((v) => v > budgetMs * 1.25).length;
  const jankRatio = jankCount / samples.length;

  return {
    sampleCount: samples.length,
    avgMs,
    avgFps,
    p95Ms,
    p99Ms,
    jankRatio,
    meetsTarget: avgFps >= targetFps * 0.95 && p95Ms <= budgetMs * 1.25,
  };
}

/**
 * Recommend the highest quality tier from benchmark results keyed by tier name.
 */
export function selectOptimalQualityTier(resultsByTier = {}, targetFps = 60) {
  const order = ['ultra', 'high', 'medium', 'low'];
  for (const tier of order) {
    const raw = resultsByTier[tier];
    if (!raw) continue;
    const stats = Array.isArray(raw) ? analyzeFrameTimes(raw, targetFps) : raw;
    if (stats.meetsTarget) return tier;
  }
  return 'low';
}
