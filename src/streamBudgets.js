// Streaming/render budgets per quality tier (task 10.1.1.2): pure
// evaluator comparing measured renderer stats against per-tier
// budgets. These numbers are STARTING POINTS to calibrate against
// real browser/device measurements (issue #8) — not measured truths.

export const STREAM_BUDGETS = {
  low: { triangles: 250_000, calls: 250, chunks: 20 },
  medium: { triangles: 600_000, calls: 450, chunks: 32 },
  high: { triangles: 1_200_000, calls: 800, chunks: 48 },
};

function clean(v) { return Number.isFinite(v) && v > 0 ? v : 0; }

// stats: { triangles, calls, chunks } (renderer.info.render + loaded
// chunk count). Unknown quality falls back to medium. Garbage-safe.
export function evaluateBudgets(stats, quality) {
  const tier = Object.prototype.hasOwnProperty.call(STREAM_BUDGETS, quality) ? quality : 'medium';
  const budget = STREAM_BUDGETS[tier];
  const s = stats && typeof stats === 'object' ? stats : {};
  const utilization = {
    triangles: clean(s.triangles) / budget.triangles,
    calls: clean(s.calls) / budget.calls,
    chunks: clean(s.chunks) / budget.chunks,
  };
  const warnings = [];
  for (const key of ['triangles', 'calls', 'chunks']) {
    if (utilization[key] > 1) {
      warnings.push(`${key} over budget (${Math.round(utilization[key] * 100)}% of ${tier} limit)`);
    }
  }
  return { ok: warnings.length === 0, tier, budget, utilization, warnings };
}
