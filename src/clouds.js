// Deterministic procedural cloud layer placement (pure, DOM-free).
// The renderer (src/main.js) turns these placements into camera-facing
// sprites that follow the player and drift with the wind. Same seed =>
// same cloud distribution; coverage follows weather state.

import { mulberry32 } from './rng.js';

export const CLOUD_WRAP_M = 2600;      // local tile size around the player
export const CLOUD_WIND = { x: 6, z: 2.5 }; // m/s drift

const COVERAGE = {
  clear: 0.35,
  rain: 0.92,
  fog: 0.8,
  storm: 1.0,
};

export function cloudCoverageForWeather(weather) {
  return COVERAGE[weather] ?? COVERAGE.clear;
}

/**
 * Seeded cloud placements in a square tile centred on the player.
 * Each placement: {x, z} local offset (m), y height above ground (m),
 * scale (sprite width m), rot (sprite roll rad), shade (0..1 tint).
 */
export function generateCloudPlacements(seed, count = 90) {
  const rng = mulberry32((seed >>> 0) || 1);
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({
      x: (rng() - 0.5) * CLOUD_WRAP_M,
      z: (rng() - 0.5) * CLOUD_WRAP_M,
      y: 110 + rng() * 90,
      scale: 180 + rng() * 340,
      rot: rng() * Math.PI * 2,
      shade: rng(),
    });
  }
  return out;
}

// Wrap a world coordinate into [centre - wrap/2, centre + wrap/2).
export function wrapAround(value, centre, wrap = CLOUD_WRAP_M) {
  let d = (value - centre) % wrap;
  if (d > wrap / 2) d -= wrap;
  if (d < -wrap / 2) d += wrap;
  return centre + d;
}

/**
 * World position of a cloud sprite at time tSec: local placement drifts
 * with the wind and wraps around the player so the layer is endless.
 */
export function cloudWorldPosition(placement, playerX, playerZ, tSec, wind = CLOUD_WIND) {
  return {
    x: wrapAround(playerX + placement.x + wind.x * tSec, playerX),
    z: wrapAround(playerZ + placement.z + wind.z * tSec, playerZ),
    y: placement.y,
  };
}
