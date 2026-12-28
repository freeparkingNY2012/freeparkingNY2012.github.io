/**
 * Task 4.1.3.1 — Tire force model with slip, load sensitivity, and combined slip.
 * Requirements: PHY-0030 series (tires)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Compute longitudinal slip ratio kappa in [-1, 1].
 */
export function computeSlipRatio(wheelLinearSpeedMs, vehicleSpeedMs) {
  const vw = toFinite(wheelLinearSpeedMs, 0);
  const vx = toFinite(vehicleSpeedMs, 0);
  const denom = Math.max(Math.abs(vx), Math.abs(vw), 0.5);
  return clamp((vw - vx) / denom, -1, 1);
}

/**
 * Compute lateral slip angle alpha in radians.
 */
export function computeSlipAngle(lateralSpeedMs, longitudinalSpeedMs) {
  const vy = toFinite(lateralSpeedMs, 0);
  const vx = toFinite(longitudinalSpeedMs, 0);
  if (Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05) return 0;
  return Math.atan2(vy, Math.max(Math.abs(vx), 0.25));
}

/**
 * Load sensitivity: peak friction coefficient decreases slightly as vertical load rises.
 */
export function computeLoadSensitiveGrip(baseMu, verticalLoadN, nominalLoadN = 4000, sensitivity = 0.04) {
  const mu0 = Math.max(0.05, toFinite(baseMu, 1.0));
  const fz = Math.max(0, toFinite(verticalLoadN, 0));
  const fz0 = Math.max(1, toFinite(nominalLoadN, 4000));
  const k = clamp(toFinite(sensitivity, 0.04), 0, 0.3);
  const factor = clamp(1 - k * ((fz - fz0) / fz0), 0.65, 1.15);
  return mu0 * factor;
}

/**
 * Simplified Pacejka-like magic formula normalized curve in [-1, 1].
 */
export function magicFormula(slip, B = 10, C = 1.65, E = 0.35) {
  const x = toFinite(slip, 0);
  const bx = B * x;
  return Math.sin(C * Math.atan(bx - E * (bx - Math.atan(bx))));
}

/**
 * Compute combined longitudinal and lateral tire forces bounded by the friction ellipse.
 * @returns {{ fxN: number, fyN: number, peakForceN: number, utilization: number, muEff: number }}
 */
export function computeTireForces({
  verticalLoadN,
  baseMu = 1.0,
  surfaceGrip = 1.0,
  slipRatio = 0,
  slipAngleRad = 0,
  nominalLoadN = 4000,
  loadSensitivity = 0.04,
}) {
  const fz = Math.max(0, toFinite(verticalLoadN, 0));
  const muSurface = Math.max(0.05, toFinite(surfaceGrip, 1.0));
  const muEff = computeLoadSensitiveGrip(baseMu * muSurface, fz, nominalLoadN, loadSensitivity);
  const peakForceN = fz * muEff;

  if (peakForceN <= 0) {
    return { fxN: 0, fyN: 0, peakForceN: 0, utilization: 0, muEff };
  }

  const kappa = clamp(toFinite(slipRatio, 0), -1, 1);
  const alpha = clamp(toFinite(slipAngleRad, 0), -Math.PI * 0.5, Math.PI * 0.5);

  const rawLong = magicFormula(kappa, 11, 1.65, 0.3);
  const rawLat = -magicFormula(alpha, 8.5, 1.55, 0.25);

  const fxRaw = rawLong * peakForceN;
  const fyRaw = rawLat * peakForceN;

  // Friction circle / ellipse bound so combined slip never exceeds peakForceN.
  const mag = Math.hypot(fxRaw, fyRaw);
  const scale = mag > peakForceN ? peakForceN / mag : 1;

  const fxN = fxRaw * scale;
  const fyN = fyRaw * scale;
  const utilization = clamp(Math.hypot(fxN, fyN) / peakForceN, 0, 1);

  return { fxN, fyN, peakForceN, utilization, muEff };
}
