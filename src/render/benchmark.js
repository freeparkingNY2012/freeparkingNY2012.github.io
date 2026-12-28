// Real frame-time benchmark runner and quality-tier recommender.

export const QUALITY_TIERS = {
  low:    { id: 'low',    label: 'Low',    renderScale: 0.75, drawDistance: 220, chunkRadius: 2, trafficCount: 8 },
  medium: { id: 'medium', label: 'Medium', renderScale: 1.0,  drawDistance: 320, chunkRadius: 3, trafficCount: 14 },
  high:   { id: 'high',   label: 'High',   renderScale: 1.0,  drawDistance: 420, chunkRadius: 3, trafficCount: 18 },
  ultra:  { id: 'ultra',  label: 'Ultra',  renderScale: 1.25, drawDistance: 520, chunkRadius: 4, trafficCount: 22 },
};

export function recommendTierFromFrameTimes(frameTimesMs, targetFps = 60) {
  if (!frameTimesMs || frameTimesMs.length === 0) {
    return { tier: 'medium', avgMs: 0, p95Ms: 0, estimatedFps: 0 };
  }
  const sorted = [...frameTimesMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avgMs = sum / sorted.length;
  const p95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  const estimatedFps = avgMs > 0 ? 1000 / avgMs : 0;
  const targetMs = 1000 / targetFps;

  let tier = 'low';
  if (p95Ms <= targetMs * 0.65) tier = 'ultra';
  else if (p95Ms <= targetMs * 0.90) tier = 'high';
  else if (p95Ms <= targetMs * 1.25) tier = 'medium';

  return {
    tier,
    avgMs: Number(avgMs.toFixed(2)),
    p95Ms: Number(p95Ms.toFixed(2)),
    estimatedFps: Math.round(estimatedFps),
  };
}
