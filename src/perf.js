// Pure benchmark-profile helpers (task 8.3.2.1, PERF-002).
// Profiles only ever contain entries measured by runBenchmark in main.js;
// these helpers sanitise, record (immutably), and recommend from them.

export const BENCHMARK_TIERS = ['low', 'medium', 'high'];

const num = (v) => (Number.isFinite(v) ? v : null);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function sanitizeBenchmarkEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  if (!BENCHMARK_TIERS.includes(entry.q)) return null;
  const ms = num(entry.ms);
  if (ms === null || ms <= 0) return null;
  const cleanMs = clamp(ms, 0.01, 10000);
  let fps = num(entry.fps);
  if (fps === null || fps <= 0) fps = 1000 / cleanMs;
  fps = clamp(fps, 0.1, 1000);
  const callsRaw = num(entry.calls);
  const calls = callsRaw === null ? 0 : Math.max(0, Math.floor(clamp(callsRaw, 0, 100000)));
  const targetRaw = num(entry.targetFps);
  const targetFps = targetRaw === null ? 60 : clamp(targetRaw, 10, 240);
  const atRaw = num(entry.at);
  const at = atRaw === null ? 0 : Math.max(0, Math.floor(atRaw));
  return { q: entry.q, ms: cleanMs, fps, calls, targetFps, at };
}

export function sanitizeBenchmarkProfiles(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = { low: null, medium: null, high: null };
  for (const tier of BENCHMARK_TIERS) out[tier] = sanitizeBenchmarkEntry(src[tier]);
  return out;
}

export function recordBenchmarkProfile(profiles, entry) {
  const base = sanitizeBenchmarkProfiles(profiles);
  const clean = sanitizeBenchmarkEntry(entry);
  if (!clean) return base;
  return { ...base, [clean.q]: clean };
}

// Extracted from runBenchmark's previous inline rule (behaviour identical):
// below 80% of target -> step down one tier; far above target on low ->
// step up to medium; otherwise keep the measured tier.
export function recommendQuality(entry, targetFps) {
  const clean = sanitizeBenchmarkEntry(entry);
  const q = clean ? clean.q : 'medium';
  const fps = clean ? clean.fps : null;
  const target = num(targetFps);
  const t = target === null ? 60 : clamp(target, 10, 240);
  if (fps !== null && fps < t * 0.8) return q === 'high' ? 'medium' : 'low';
  if (fps !== null && fps > t * 1.5 && q === 'low') return 'medium';
  return q;
}

export function formatBenchmarkProfiles(profiles) {
  const clean = sanitizeBenchmarkProfiles(profiles);
  const parts = [];
  for (const tier of BENCHMARK_TIERS) {
    const e = clean[tier];
    if (e) parts.push(`${tier} ${e.ms.toFixed(2)} ms / ${e.fps.toFixed(1)} FPS`);
  }
  return parts.join(' · ');
}
