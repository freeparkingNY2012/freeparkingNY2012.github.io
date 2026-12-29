/**
 * Anti-roll bar (sway bar) model.
 * Requirements: SPEC §6.2 (Anti-roll bars), §6.1 (Body roll)
 * Pure DOM-free module.
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Compute the anti-roll bar correction forces for one axle.
 * The bar resists relative compression between the two wheels, transferring
 * load toward the more-compressed (outer) wheel to reduce body roll.
 *
 * @param {number} deltaTravelM difference in suspension compression (left - right), meters
 * @param {number} stiffnessNmPerRad anti-roll bar torsional stiffness (N m / rad)
 * @param {number} trackWidthM axle track width, meters
 * @returns {{leftForceN:number, rightForceN:number}} corrective vertical forces (N)
 */
export function computeAntiRollForces(deltaTravelM, stiffnessNmPerRad, trackWidthM) {
  const tw = Math.max(0.5, trackWidthM);
  const angleRad = clamp(deltaTravelM / tw, -0.5, 0.5); // bar twist
  const barTorqueNm = stiffnessNmPerRad * angleRad;
  const forceN = barTorqueNm / (tw / 2);
  // More-compressed wheel is lifted (positive), the other is pushed down.
  return { leftForceN: forceN, rightForceN: -forceN };
}
