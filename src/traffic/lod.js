/**
 * Traffic LOD policy (task 5.1.4.1, WRL-0048 / PERF-0016).
 *
 * DOM-free, deterministic distance/density-based level of detail for
 * traffic agents. The policy decides; the caller applies braking,
 * kinematics and rendering. No rendering here by design.
 *
 * Detail levels:
 *   0 - simulate at full fidelity (every tick, full physics/AI)
 *   1 - reduced fidelity (distance-staggered update slots; caller may skip
 *       fine-grained work such as lane changes and per-axle loads)
 *   2 - inactive (beyond the population budget or the far cutoff; the
 *       caller should hide or defer the agent)
 *
 * Population budget: at most `maxActive` agents may hold detail 0 or 1,
 * chosen by distance (nearest first, id tiebreak). Budget counts are soft
 * targets: the plan reports `summary` so callers/benchmarks can assert
 * against them.
 */
'use strict';

const TIERS = Object.freeze({
  low:    Object.freeze({ maxActive: 4,  fullDistance: 60,  farDistance: 130, updateEvery: 4 }),
  medium: Object.freeze({ maxActive: 8,  fullDistance: 110, farDistance: 240, updateEvery: 2 }),
  high:   Object.freeze({ maxActive: 12, fullDistance: 160, farDistance: 350, updateEvery: 1 }),
  ultra:  Object.freeze({ maxActive: 16, fullDistance: 220, farDistance: 500, updateEvery: 1 }),
});
const DEFAULT_TIER = 'high';

export function normalizeTier(tier) {
  return typeof tier === 'string' && Object.prototype.hasOwnProperty.call(TIERS, tier.toLowerCase())
    ? tier.toLowerCase()
    : DEFAULT_TIER;
}
export function tierBudget(tier) {
  return TIERS[normalizeTier(tier)];
}
export const LOD_TIERS = TIERS;

function distance2D(ax, az, bx, bz) {
  const dx = ax - bx, dz = az - bz;
  return Math.hypot(dx, dz);
}

// Deterministic update slot for reduced-fidelity agents: spread over
// `updateEvery` frames by id so a whole crowd never simulates on one frame.
export function lodDecision(vehicle, playerX, playerZ, tier = DEFAULT_TIER, frameIndex = 0) {
  if (!vehicle || !Number.isFinite(playerX) || !Number.isFinite(playerZ)) {
    throw new TypeError('lodDecision requires a vehicle and finite player coordinates');
  }
  const budget = tierBudget(tier);
  const distance = distance2D(vehicle.x, vehicle.z, playerX, playerZ);
  let detail;
  if (distance <= budget.fullDistance) detail = 0;
  else if (distance <= budget.farDistance) detail = 1;
  else detail = 2;
  const id = Number.isFinite(vehicle.id) ? Math.abs(Math.trunc(vehicle.id)) : 0;
  const f = Number.isFinite(frameIndex) ? Math.trunc(frameIndex) : 0;
  const onSlot = budget.updateEvery <= 1 || (f % budget.updateEvery) === (id % budget.updateEvery);
  const shouldUpdate = detail === 0 || (detail === 1 && onSlot);
  return { vehicle, distance, detail, shouldUpdate, updateEvery: budget.updateEvery, slot: id % Math.max(1, budget.updateEvery) };
}

/**
 * Full plan for one frame. Sorts by distance (id tiebreak), marks the
 * nearest `maxActive` as active (detail 0 or 1), and everything else as
 * culled (detail 2, shouldUpdate false). Pure: no mutation of inputs.
 */
export function lodPlan(vehicles, playerX, playerZ, tier = DEFAULT_TIER, frameIndex = 0) {
  if (!Array.isArray(vehicles)) throw new TypeError('lodPlan requires an array of vehicles');
  const budget = tierBudget(tier);
  const scored = vehicles.map((vehicle) => lodDecision(vehicle, playerX, playerZ, tier, frameIndex));
  scored.sort((a, b) => (a.distance - b.distance) || ((a.vehicle.id ?? 0) - (b.vehicle.id ?? 0)));
  let activeCount = 0;
  for (const d of scored) {
    if (d.detail <= 1 && activeCount < budget.maxActive) { activeCount++; continue; }
    d.detail = 2; d.shouldUpdate = false;
  }
  const sim = scored.filter((d) => d.detail === 0).length;
  const reduced = scored.filter((d) => d.detail === 1).length;
  const culled = scored.filter((d) => d.detail === 2).length;
  return {
    tier: normalizeTier(tier),
    budget: { ...budget },
    decisions: scored,
    summary: { total: scored.length, full: sim, reduced, culled, active: sim + reduced },
  };
}
