// Drive America — traffic performance LOD (task 5.1.4.1).
// Distance- and density-based update-rate and detail scaling for
// traffic, plus population budgets per quality tier. DOM-free; the
// policy only — no rendering changes.
DA.traffic_lod = (function () {
  "use strict";

  // Quality tiers: how traffic fidelity is scaled.
  // updateRate: fraction of full update steps applied per frame
  // detail:     fraction of vehicles that get full lane/detail updates
  const TIERS = {
    high:   { updateRate: 1.0, detail: 1.0, populationScale: 1.0 },
    medium: { updateRate: 0.5, detail: 0.6, populationScale: 0.75 },
    low:    { updateRate: 0.25, detail: 0.3, populationScale: 0.5 },
  };

  const DEFAULTS = {
    tier: "high",
    nearDistance: 250,    // within this distance: full fidelity
    farDistance: 1200,    // beyond this distance: minimum fidelity
    fullUpdateRate: 1.0,
    minUpdateRate: 0.1,
    maxPopulation: 120,   // base cap the budget scales
  };

  // Distance-based update rate: 1.0 near, dropping to the tier's
  // minimum at/beyond the far distance. Linear interpolation in
  // normalized distance.
  function updateRateForDistance(distance, tier, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const t = TIERS[tier] || TIERS.high;
    const d = Math.max(0, distance);
    if (d <= p.nearDistance) return p.fullUpdateRate;
    if (d >= p.farDistance) return p.minUpdateRate;
    const span = p.farDistance - p.nearDistance;
    const t01 = (d - p.nearDistance) / span;
    const target = p.minUpdateRate;
    // Blend from fullUpdateRate to the tier's floor rate.
    const floor = t.updateRate * p.minUpdateRate + (1 - p.minUpdateRate) * 0;
    const lo = Math.min(p.fullUpdateRate, floor);
    const hi = Math.max(p.fullUpdateRate, floor);
    const rate = hi + (lo - hi) * t01;
    return Math.max(p.minUpdateRate, Math.min(p.fullUpdateRate, rate));
  }

  // Distance-based detail fraction: 1.0 near, dropping to the tier's
  // detail fraction far away.
  function detailForDistance(distance, tier, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const t = TIERS[tier] || TIERS.high;
    const d = Math.max(0, distance);
    if (d <= p.nearDistance) return 1.0;
    if (d >= p.farDistance) return t.detail;
    const span = p.farDistance - p.nearDistance;
    const t01 = (d - p.nearDistance) / span;
    return 1.0 + (t.detail - 1.0) * t01;
  }

  // Population budget for a tier: the base cap scaled by the tier's
  // population scale, clamped to at least 1.
  function populationBudget(tier, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const t = TIERS[tier] || TIERS.high;
    return Math.max(1, Math.floor(p.maxPopulation * t.populationScale));
  }

  // Decide whether a vehicle at `distance` should receive a full update
  // this step, given the tier's detail fraction. Deterministic per
  // vehicle id: uses a hash of the id to avoid visible flicker.
  function shouldUpdate(vehicle, distance, tier, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const detail = detailForDistance(distance, tier, p);
    if (detail >= 1) return true;
    if (detail <= 0) return false;
    const key = String(vehicle.id != null ? vehicle.id : (vehicle.position ? vehicle.position[0] : 0));
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const norm = ((h >>> 0) % 1000) / 1000;
    return norm < detail;
  }

  // Compute a per-vehicle update decision for the whole fleet.
  // Reference point: the camera/observer position [x, z].
  // Returns a Map from vehicle id -> { update: bool, rate, detail }.
  function evaluateFleet(vehicles, observer, tier, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const [ox, oz] = observer;
    const out = new Map();
    for (const v of vehicles) {
      const dx = (v.position[0] != null ? v.position[0] : 0) - ox;
      const dz = (v.position[2] != null ? v.position[2] : 0) - oz;
      const distance = Math.hypot(dx, dz);
      const rate = updateRateForDistance(distance, tier, p);
      const detail = detailForDistance(distance, tier, p);
      out.set(v.id, {
        update: shouldUpdate(v, distance, tier, p),
        rate,
        detail,
        distance,
      });
    }
    return out;
  }

  // Apply the population budget to a candidate vehicle list, returning
  // the vehicles that survive the budget. Nearest vehicles are kept
  // first (fidelity prioritized by proximity to the observer).
  function applyBudget(vehicles, observer, tier, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const budget = populationBudget(tier, p);
    if (vehicles.length <= budget) return vehicles.slice();
    const ranked = vehicles
      .map((v) => {
        const dx = (v.position[0] != null ? v.position[0] : 0) - (observer[0] || 0);
        const dz = (v.position[2] != null ? v.position[2] : 0) - (observer[1] || 0);
        return { v, distance: Math.hypot(dx, dz) };
      })
      .sort((a, b) => a.distance - b.distance);
    return ranked.slice(0, budget).map((r) => r.v);
  }

  // The tier scaled by an observed frame budget: pick the tier with the
  // smallest population budget that still covers the desired active
  // count (the tightest fit), falling back to the lowest tier when
  // the desired count exceeds every budget.
  function tierForBudget(desiredActive, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const order = ["low", "medium", "high"];
    let best = null;
    let bestBudget = Infinity;
    for (const tier of order) {
      const budget = populationBudget(tier, p);
      if (budget >= desiredActive && budget < bestBudget) {
        best = tier;
        bestBudget = budget;
      }
    }
    return best || "low";
  }

  return {
    TIERS,
    DEFAULTS,
    updateRateForDistance,
    detailForDistance,
    populationBudget,
    shouldUpdate,
    evaluateFleet,
    applyBudget,
    tierForBudget,
  };
})();
