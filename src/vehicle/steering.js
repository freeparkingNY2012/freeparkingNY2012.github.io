/**
 * Task 4.1.5.1 — Steering geometry, Ackermann approximation, and self-aligning torque.
 * Requirements: PHY-0020 series (steering)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Compute left and right front wheel angles using Ackermann geometry approximation.
 * Positive steerAngleRad = turn right.
 */
export function computeAckermannAngles(steerAngleRad, wheelbaseM = 2.7, trackWidthM = 1.6) {
  const delta = toFinite(steerAngleRad, 0);
  const L = Math.max(0.5, toFinite(wheelbaseM, 2.7));
  const T = Math.max(0.5, toFinite(trackWidthM, 1.6));

  if (Math.abs(delta) < 1e-5) {
    return { leftRad: 0, rightRad: 0 };
  }

  const R = L / Math.tan(Math.abs(delta));
  const inner = Math.atan(L / Math.max(0.2, R - T * 0.5));
  const outer = Math.atan(L / (R + T * 0.5));

  return delta > 0
    ? { leftRad: outer, rightRad: inner }
    : { leftRad: -inner, rightRad: -outer };
}

/**
 * Compute self-aligning torque (Nm) from lateral tire force and pneumatic trail.
 * Returns a restoring torque that opposes the slip/steering angle.
 */
export function computeSelfAligningTorque({
  steerAngleRad = 0,
  lateralForceN = 0,
  pneumaticTrailM = 0.04,
  casterRad = 0.11,
  speedMs = 0,
}) {
  const speedScale = clamp(Math.abs(toFinite(speedMs, 0)) / 12, 0, 1);
  const trail = Math.max(0.01, toFinite(pneumaticTrailM, 0.04)) + Math.abs(Math.sin(toFinite(casterRad, 0.11))) * 0.02;
  const restoring = -toFinite(steerAngleRad, 0) * 8.0 * speedScale - toFinite(lateralForceN, 0) * trail * 0.002;
  return clamp(restoring, -35, 35);
}

/**
 * Step steering wheel state with lock limits and rate limiting.
 */
export function stepSteeringState(state, {
  driverInput = 0,
  speedMs = 0,
  maxWheelLockRad = 0.52,
  steeringRatio = 14.5,
  rateLimitRadPerSec = 3.8,
  dt = 1 / 120,
}) {
  const stepDt = clamp(toFinite(dt, 1 / 120), 1e-5, 0.05);
  const input = clamp(toFinite(driverInput, 0), -1, 1);
  const maxLock = Math.max(0.1, toFinite(maxWheelLockRad, 0.52));
  const speedFactor = clamp(1 - (Math.abs(toFinite(speedMs, 0)) * 3.6) / 340, 0.35, 1);
  const targetWheelAngle = clamp(input * maxLock * speedFactor, -maxLock, maxLock);

  const prev = clamp(toFinite(state.wheelAngleRad, 0), -maxLock, maxLock);
  const maxDelta = Math.max(0.1, toFinite(rateLimitRadPerSec, 3.8)) * stepDt;
  const nextAngle = clamp(prev + clamp(targetWheelAngle - prev, -maxDelta, maxDelta), -maxLock, maxLock);

  state.wheelAngleRad = nextAngle;
  state.steeringWheelAngleRad = nextAngle * Math.max(1, toFinite(steeringRatio, 14.5));
  return state;
}
