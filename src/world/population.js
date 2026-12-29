/**
 * Traffic population density manager.
 * Requirements: SPEC §14 (Performance tiers — traffic density), §3.3 (Traffic density)
 * Pure DOM-free module. Determines active vehicle count and spawn cadence from
 * time-of-day, biome, and the selected quality tier.
 */

const TIER_MULTIPLIER = { low: 0.4, medium: 0.7, high: 1.0, ultra: 1.4 };
const BIOME_MULTIPLIER = {
  urban: 1.6,
  suburban: 1.0,
  highway: 0.9,
  rural: 0.5,
  desert: 0.35,
};

/** Rush-hour weighting over a 24h clock (two peaks ~8h and ~18h). */
function timeOfDayWeight(hour) {
  const h = ((hour % 24) + 24) % 24;
  const morning = Math.exp(-((h - 8) ** 2) / 4);
  const evening = Math.exp(-((h - 18) ** 2) / 6);
  const night = h < 5 || h > 22 ? 0.25 : 1.0;
  return Math.min(1.5, Math.max(0.2, night * (0.5 + morning + evening)));
}

export function computeTrafficDensity({ hour = 12, biome = 'suburban', tier = 'high', baseCount = 40 } = {}) {
  const tierMul = TIER_MULTIPLIER[tier] ?? 1.0;
  const biomeMul = BIOME_MULTIPLIER[biome] ?? 1.0;
  const timeMul = timeOfDayWeight(hour);
  const count = Math.max(0, Math.round(baseCount * tierMul * biomeMul * timeMul));
  return { count, tierMul, biomeMul, timeMul };
}

/**
 * Returns spawn interval (seconds) for the given active density and a fixed sim dt.
 */
export function computeSpawnInterval(activeCount, targetCount, dt = 1 / 60) {
  if (activeCount >= targetCount) return Infinity;
  const deficit = targetCount - activeCount;
  // Spread the deficit over ~20 seconds of catch-up.
  return Math.max(dt, 20 / Math.max(1, deficit));
}
