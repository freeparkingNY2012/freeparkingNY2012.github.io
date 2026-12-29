/**
 * Yaw / pitch / roll chassis dynamics.
 * Requirements: SPEC §6.1 (Yaw dynamics, rotational inertia, body roll, pitch, dive, squat)
 * Pure DOM-free module.
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Yaw angular acceleration from front/rear lateral axle forces.
 * Moment = (Fy_front * a - Fy_rear * b) / Iz  (positive = clockwise turn).
 *
 * @param {number} fyFrontN lateral force at front axle (N, + = left)
 * @param {number} fyRearN lateral force at rear axle (N)
 * @param {number} aM distance CG->front axle (m)
 * @param {number} bM distance CG->rear axle (m)
 * @param {number} izKgM2 yaw moment of inertia (kg m^2)
 * @returns {number} yaw angular acceleration (rad/s^2)
 */
export function computeYawAccel(fyFrontN, fyRearN, aM, bM, izKgM2) {
  const iz = Math.max(1, izKgM2);
  return (fyFrontN * aM - fyRearN * bM) / iz;
}

/**
 * Steady-state body roll angle from lateral acceleration and roll stiffness ratio.
 * @param {number} ayMs2 lateral acceleration (m/s^2)
 * @param {number} rollStiffnessRatio rear/(front+rear), 0..1 (higher = understeer tendency)
 * @param {number} maxRollRad max roll at 1g (rad)
 * @returns {number} roll angle (rad, + = roll outward)
 */
export function computeBodyRoll(ayMs2, rollStiffnessRatio, maxRollRad) {
  const ratio = clamp(rollStiffnessRatio, 0, 1);
  const g = 9.80665;
  const latG = ayMs2 / g;
  return clamp(latG * maxRollRad, -maxRollRad, maxRollRad) * (1 - ratio * 0.3);
}

/**
 * Pitch angle from longitudinal acceleration (dive under braking, squat under accel).
 * @param {number} axMs2 longitudinal acceleration (m/s^2, + = accel)
 * @param {number} maxPitchRad max pitch at 1g (rad)
 * @returns {number} pitch angle (rad, + = squat/rear-down)
 */
export function computeBodyPitch(axMs2, maxPitchRad) {
  const g = 9.80665;
  const longG = axMs2 / g;
  return clamp(longG * maxPitchRad, -maxPitchRad, maxPitchRad);
}
