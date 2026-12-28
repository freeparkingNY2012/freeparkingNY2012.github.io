// Pure dirt-layering model (task 3.2.2.3, dirt part): dust/mud level
// accumulated from surface exposure, mapped to a paint tint + roughness.
// Damage/scratches are deliberately NOT modelled here — the game has no
// collision-impulse events yet, so claiming damage visuals would be
// fake. This module only tracks surface dirt, honestly labelled.
import { SURFACES } from './physics.js';

export function surfaceKeyOf(surf) {
  // Grade-aware callers wrap the canonical surface to add dynamics metadata.
  // Resolve that wrapper before doing identity checks so off-road dirt and
  // audio surface classification do not silently fall back to asphalt.
  const base = surf && surf.baseSurface ? surf.baseSurface : surf;
  for (const k of Object.keys(SURFACES)) if (SURFACES[k] === base) return k;
  if (surf && typeof surf.label === 'string') {
    const match = Object.keys(SURFACES).find((k) => SURFACES[k].label === surf.label);
    if (match) return match;
  }
  return 'asphalt';
}

// Dirt deposition rate (level/second at reference speed) by surface key.
// Offroad surfaces dirty the car; asphalt slowly polishes it clean.
const DIRT_RATES = {
  asphalt: -0.002,
  wet: -0.003,
  gravel: 0.008,
  grass: 0.010,
  desert: 0.014,
};
export function dirtRateForSurface(surfaceKey) {
  return Object.prototype.hasOwnProperty.call(DIRT_RATES, surfaceKey) ? DIRT_RATES[surfaceKey] : 0;
}

const RAIN_WASH = 0.006; // extra cleaning per second while raining

// Advance dirt level one step. dirt 0..1 (0 clean, 1 filthy). Deposition
// scales with speed up to 20 m/s; cleaning also needs motion (a parked
// car does not polish itself), except rain wash-off which works parked.
export function dirtStep(dirt, surfaceKey, speedAbs, dt, raining) {
  const d0 = Math.max(0, Math.min(1, Number.isFinite(dirt) ? dirt : 0));
  const step = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
  const speed = Math.max(0, Math.abs(Number.isFinite(speedAbs) ? speedAbs : 0));
  const rate = dirtRateForSurface(surfaceKey);
  const speedF = Math.min(1, speed / 20);
  let delta;
  if (rate >= 0) delta = rate * (0.25 + 0.75 * speedF) * step;
  else delta = rate * (speed > 1 ? 1 : 0) * step;
  if (raining) delta -= RAIN_WASH * step;
  return Math.max(0, Math.min(1, d0 + delta));
}

// Dusty-brown tint: lerp base paint RGB toward dust colour. Blend caps
// at 55% so the car colour stays recognisable even when filthy.
// baseRGB is [r,g,b] 0..1 (three.js Color components); returns new array.
const DUST_RGB = [0.45, 0.36, 0.26];
export function dirtTint(dirt, baseRGB) {
  const d = Math.max(0, Math.min(1, Number.isFinite(dirt) ? dirt : 0));
  const k = d * 0.55;
  const base = Array.isArray(baseRGB) ? baseRGB : [1, 1, 1];
  return base.map((c, i) => {
    const v = Number.isFinite(c) ? Math.max(0, Math.min(1, c)) : 1;
    return v + (DUST_RGB[i] - v) * k;
  });
}
export function dirtRoughness(dirt, baseRoughness = 0.32) {
  const d = Math.max(0, Math.min(1, Number.isFinite(dirt) ? dirt : 0));
  const b = Math.max(0, Math.min(1, Number.isFinite(baseRoughness) ? baseRoughness : 0.32));
  return Math.min(1, b + d * 0.35);
}
