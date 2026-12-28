/**
 * Task 4.1.9.1 — Aerodynamic drag, downforce, and slipstream reduction.
 * Requirements: PHY-0140 series (aerodynamics)
 * Pure DOM-free module.
 */

export const STD_AIR_DENSITY = 1.225;

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Compute aerodynamic drag and front/rear downforce in Newtons.
 */
export function computeAeroForces({
  speedMs = 0,
  airDensity = STD_AIR_DENSITY,
  dragCoeff = 0.32,
  frontalAreaM2 = 2.2,
  downforceCoeff = 0.2,
  frontDownforceRatio = 0.42,
  slipstreamFactor = 0,
}) {
  const v = toFinite(speedMs, 0);
  const rho = Math.max(0.1, toFinite(airDensity, STD_AIR_DENSITY));
  const cd = Math.max(0, toFinite(dragCoeff, 0.32));
  const area = Math.max(0.1, toFinite(frontalAreaM2, 2.2));
  const cl = toFinite(downforceCoeff, 0.2);
  const fRatio = clamp(toFinite(frontDownforceRatio, 0.42), 0, 1);
  const slip = clamp(toFinite(slipstreamFactor, 0), 0, 0.45);

  const q = 0.5 * rho * v * v;
  const dragN = q * cd * area * (1 - slip);
  const totalDownforceN = q * cl * area * (1 - slip * 0.6);

  return {
    dragN,
    totalDownforceN,
    frontDownforceN: totalDownforceN * fRatio,
    rearDownforceN: totalDownforceN * (1 - fRatio),
  };
}
