// Saved benchmark profiles (task 8.3.2.1): pure helpers to sanitize,
// add/remove, and format profiles persisted in the save. A profile is a
// snapshot of one in-page benchmark run (measured ms/frame + the quality
// tier it recommended). Nothing here fabricates measurements — callers
// pass numbers the live benchmark actually measured this session.

export const MAX_BENCHMARK_PROFILES = 12;
export const BENCHMARK_TIERS = ['low', 'medium', 'high'];

function finiteNum(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}
function clampNum(v, lo, hi, fallback) {
  const n = finiteNum(v, fallback);
  return Math.max(lo, Math.min(hi, n));
}
function cleanLabel(v, fallback) {
  const s = typeof v === 'string' ? v.trim().slice(0, 24) : '';
  return s || fallback;
}

// Sanitize one raw profile; returns null when the entry is unusable
// (non-object, or ms/fps not positive finite numbers).
export function sanitizeBenchmarkProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const ms = finiteNum(raw.msPerFrame, NaN);
  const fps = finiteNum(raw.fps, NaN);
  if (!(ms > 0) || !(fps > 0)) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 40) : `bench-${Math.round(finiteNum(raw.at, 0))}`,
    label: cleanLabel(raw.label, 'Benchmark'),
    deviceLabel: cleanLabel(raw.deviceLabel, ''),
    tier: BENCHMARK_TIERS.includes(raw.tier) ? raw.tier : 'medium',
    msPerFrame: clampNum(ms, 0.01, 1000, 16.7),
    fps: clampNum(fps, 0.1, 1000, 60),
    targetFps: clampNum(raw.targetFps, 1, 500, 60),
    calls: Math.max(0, Math.min(100000, Math.round(finiteNum(raw.calls, 0)))),
    at: Math.max(0, Math.round(finiteNum(raw.at, 0))),
  };
}

export function sanitizeBenchmarkProfiles(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const entry of raw) {
    const p = sanitizeBenchmarkProfile(entry);
    if (p) out.push(p);
    if (out.length >= MAX_BENCHMARK_PROFILES) break;
  }
  return out;
}

// Build + sanitize a profile from a benchmark result. `at` is epoch ms
// supplied by the caller (keeps this module clock-free and testable).
export function makeBenchmarkProfile(result) {
  if (!result || typeof result !== 'object') return null;
  return sanitizeBenchmarkProfile({
    ...result,
    id: typeof result.id === 'string' && result.id ? result.id
      : `bench-${Math.round(finiteNum(result.at, 0))}-${Math.round(finiteNum(result.fps, 0))}`,
  });
}

// Immutable add: newest last, oldest dropped past the cap. Duplicate ids
// replace the existing entry (re-running a benchmark refreshes it).
export function addBenchmarkProfile(list, profile) {
  const clean = sanitizeBenchmarkProfile(profile);
  if (!clean) return sanitizeBenchmarkProfiles(list);
  const base = sanitizeBenchmarkProfiles(list).filter(p => p.id !== clean.id);
  base.push(clean);
  return base.slice(-MAX_BENCHMARK_PROFILES);
}

export function removeBenchmarkProfile(list, id) {
  return sanitizeBenchmarkProfiles(list).filter(p => p.id !== id);
}

// Tier a profile applies ('low'|'medium'|'high'); never 'auto' — applying
// a profile means committing to that measured tier.
export function applyProfileTier(profile) {
  const p = sanitizeBenchmarkProfile(profile);
  return p ? p.tier : 'medium';
}

export function formatProfileLine(p) {
  const clean = sanitizeBenchmarkProfile(p);
  if (!clean) return '';
  const when = clean.at > 0 ? new Date(clean.at).toISOString().slice(0, 10) : 'unknown date';
  const dev = clean.deviceLabel ? ` · ${clean.deviceLabel}` : '';
  return `${clean.label} — ${clean.tier}, ${clean.msPerFrame.toFixed(2)} ms (${clean.fps.toFixed(0)} FPS) for ${clean.targetFps} FPS target · ${when}${dev}`;
}
