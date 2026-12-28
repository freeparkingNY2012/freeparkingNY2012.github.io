// DOM-free traffic level-of-detail policy for Issue #294.
// This module does not render or mutate vehicles. It supplies deterministic
// distance fidelity and quality-tier population budgets to the shipped loop.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;

export const TRAFFIC_LOD_PROFILES = Object.freeze({
  high: Object.freeze({ population: 24, near: 140, far: 560, farHz: 15, farDetail: 0.35 }),
  medium: Object.freeze({ population: 16, near: 110, far: 440, farHz: 10, farDetail: 0.25 }),
  low: Object.freeze({ population: 10, near: 80, far: 320, farHz: 5, farDetail: 0.15 }),
});

export function sanitizeTrafficQuality(quality) {
  return Object.prototype.hasOwnProperty.call(TRAFFIC_LOD_PROFILES, quality) ? quality : 'medium';
}

export function trafficLodProfile(quality = 'auto') {
  // Auto is a policy default for pure callers; the game passes appliedQuality
  // so its measured tier is respected.
  return TRAFFIC_LOD_PROFILES[sanitizeTrafficQuality(quality === 'auto' ? 'medium' : quality)];
}

export function trafficPopulationBudget(quality = 'auto', density = 0.6) {
  const profile = trafficLodProfile(quality);
  const d = clamp(finite(density, 0.6), 0, 1);
  return Math.max(1, Math.round(profile.population * (0.25 + 0.75 * d)));
}

/**
 * Return update cadence and transform-detail fidelity for one distance.
 * Near vehicles use full 60 Hz updates. Far vehicles update at the tier's
 * reduced rate and carry a lower detail value for transform synchronization.
 */
export function trafficLodAt(distance, quality = 'auto') {
  const profile = trafficLodProfile(quality);
  const d = Math.max(0, finite(distance, profile.far));
  if (d <= profile.near) return { level: 'near', distance: d, updateHz: 60, detail: 1 };
  if (d >= profile.far) return { level: 'far', distance: d, updateHz: profile.farHz, detail: profile.farDetail };
  const t = (d - profile.near) / (profile.far - profile.near);
  return {
    level: 'mid', distance: d,
    updateHz: 60 + (profile.farHz - 60) * t,
    detail: 1 + (profile.farDetail - 1) * t,
  };
}

/**
 * Advance one entity's LOD accumulator without touching its physics state.
 * Near entities always update. Reduced-rate entities retain accumulated frame
 * time until their interval elapses; catch-up is capped to avoid tab-resume
 * jumps. The returned dt is the amount the caller may feed to its follower.
 */
export function trafficLodStep(previous, distance, dt, quality = 'auto') {
  const lod = trafficLodAt(distance, quality);
  const frameDt = Math.max(0, finite(dt, 0));
  if (lod.updateHz >= 60) return { lod, dt: frameDt, shouldUpdate: true, accumulator: 0 };
  const accumulator = Math.max(0, finite(previous?.lodAccumulator, 0)) + frameDt;
  const interval = 1 / lod.updateHz;
  if (accumulator + 1e-9 < interval) return { lod, dt: 0, shouldUpdate: false, accumulator };
  return { lod, dt: Math.min(accumulator, 0.2), shouldUpdate: true, accumulator: 0 };
}

/**
 * Deterministically select the nearest active entities within a population
 * budget. The returned assignments are data only; callers decide how to apply
 * them. Ties are broken by id (or array index for id-less entities).
 */
export function assignTrafficLod(entities, observer, quality = 'auto', density = 0.6) {
  const budget = trafficPopulationBudget(quality, density);
  const ox = finite(observer?.x, 0), oz = finite(observer?.z, 0);
  const candidates = (Array.isArray(entities) ? entities : [])
    .map((entity, index) => ({
      entity, index, id: Number.isFinite(entity?.id) ? entity.id : index,
      distance: Math.hypot(finite(entity?.x, 0) - ox, finite(entity?.z, 0) - oz),
    }))
    .sort((a, b) => a.distance - b.distance || a.id - b.id || a.index - b.index);
  const active = candidates.filter((entry) => entry.entity?.active !== false);
  const selected = new Set(active.slice(0, budget).map((entry) => entry.index));
  return candidates.map((entry) => ({
    index: entry.index, id: entry.id, distance: entry.distance,
    active: entry.entity?.active !== false,
    selected: entry.entity?.active !== false && selected.has(entry.index),
    ...trafficLodAt(entry.distance, quality),
  }));
}
