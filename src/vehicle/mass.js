/**
 * Task 4.1.2.1 — Vehicle mass, center of gravity, and weight distribution.
 * Requirements: PHY-0001, PHY-0002, PHY-0004
 * Pure DOM-free module.
 */

export const GRAVITY_MS2 = 9.80665;

function toFinite(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/**
 * Compute static front/rear axle loads (in Newtons) from vehicle mass and weight distribution.
 * @param {object} params
 * @param {number} params.massKg Total vehicle mass in kilograms (> 0)
 * @param {number} params.frontWeightRatio Fraction of mass on front axle (0..1)
 * @returns {{ totalWeightN: number, frontLoadN: number, rearLoadN: number, frontMassKg: number, rearMassKg: number }}
 */
export function computeStaticAxleLoads({ massKg, frontWeightRatio }) {
  const m = Math.max(0, toFinite(massKg, 0));
  const fRatio = clamp(toFinite(frontWeightRatio, 0.5), 0, 1);
  const rRatio = 1 - fRatio;
  const totalWeightN = m * GRAVITY_MS2;
  return {
    totalWeightN,
    frontLoadN: totalWeightN * fRatio,
    rearLoadN: totalWeightN * rRatio,
    frontMassKg: m * fRatio,
    rearMassKg: m * rRatio,
  };
}

/**
 * Compute center-of-gravity longitudinal distances from front (a) and rear (b) axles.
 * @param {object} params
 * @param {number} params.wheelbaseM Distance between front and rear axles (m)
 * @param {number} params.frontWeightRatio Fraction of mass on front axle (0..1)
 * @returns {{ frontAxleToCgM: number, rearAxleToCgM: number }}
 */
export function computeCgDistances({ wheelbaseM, frontWeightRatio }) {
  const L = Math.max(0, toFinite(wheelbaseM, 0));
  const fRatio = clamp(toFinite(frontWeightRatio, 0.5), 0, 1);
  // Higher front weight ratio means CG is closer to the front axle.
  const frontAxleToCgM = L * (1 - fRatio);
  const rearAxleToCgM = L * fRatio;
  return { frontAxleToCgM, rearAxleToCgM };
}

/**
 * Compute dynamic front/rear axle loads including longitudinal acceleration load transfer.
 * Positive longAccelMs2 = accelerating forward (transfers load rearward).
 * Negative longAccelMs2 = braking (transfers load forward).
 * @param {object} params
 * @param {number} params.massKg Total vehicle mass (kg)
 * @param {number} params.frontWeightRatio Static front weight ratio (0..1)
 * @param {number} params.wheelbaseM Wheelbase (m)
 * @param {number} params.cgHeightM Center of gravity height above ground (m)
 * @param {number} [params.longAccelMs2=0] Longitudinal acceleration (m/s^2)
 * @param {number} [params.downforceFrontN=0] Aerodynamic downforce on front axle (N)
 * @param {number} [params.downforceRearN=0] Aerodynamic downforce on rear axle (N)
 * @returns {{ totalWeightN: number, transferN: number, frontLoadN: number, rearLoadN: number }}
 */
export function computeDynamicAxleLoads({
  massKg,
  frontWeightRatio,
  wheelbaseM,
  cgHeightM,
  longAccelMs2 = 0,
  downforceFrontN = 0,
  downforceRearN = 0,
}) {
  const m = Math.max(0, toFinite(massKg, 0));
  const L = Math.max(1e-6, toFinite(wheelbaseM, 1));
  const h = Math.max(0, toFinite(cgHeightM, 0));
  const ax = toFinite(longAccelMs2, 0);
  const dfF = Math.max(0, toFinite(downforceFrontN, 0));
  const dfR = Math.max(0, toFinite(downforceRearN, 0));

  const { totalWeightN, frontLoadN: staticF, rearLoadN: staticR } = computeStaticAxleLoads({
    massKg: m,
    frontWeightRatio,
  });

  // deltaF = m * ax * h / L
  const transferN = (m * ax * h) / L;
  const maxTotal = totalWeightN + dfF + dfR;

  const rawFront = staticF - transferN + dfF;
  const rawRear = staticR + transferN + dfR;

  const frontLoadN = clamp(rawFront, 0, maxTotal);
  const rearLoadN = clamp(rawRear, 0, maxTotal);

  return { totalWeightN, transferN, frontLoadN, rearLoadN };
}

/**
 * Compute lateral load transfer across an axle during cornering.
 * @param {object} params
 * @param {number} params.massKg Total vehicle mass (kg)
 * @param {number} params.trackWidthM Track width (m)
 * @param {number} params.cgHeightM CG height (m)
 * @param {number} params.latAccelMs2 Lateral acceleration (m/s^2)
 * @returns {number} Load transferred from inside wheels to outside wheels (N)
 */
export function computeLateralLoadTransfer({ massKg, trackWidthM, cgHeightM, latAccelMs2 = 0 }) {
  const m = Math.max(0, toFinite(massKg, 0));
  const t = Math.max(1e-6, toFinite(trackWidthM, 1));
  const h = Math.max(0, toFinite(cgHeightM, 0));
  const ay = toFinite(latAccelMs2, 0);
  return (m * ay * h) / t;
}
