/**
 * Task 4.1.7.1 — Transmission gear ratios, clutch engagement, and differential behavior.
 * Requirements: PHY-0090 series (drivetrain/transmission)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function computeWheelTorque({
  engineTorqueNm = 0,
  gearRatio = 1,
  finalDrive = 3.5,
  clutchEngagement = 1,
  efficiency = 0.88,
}) {
  const tEng = toFinite(engineTorqueNm, 0);
  const g = toFinite(gearRatio, 0);
  const fd = toFinite(finalDrive, 1);
  const clutch = clamp(toFinite(clutchEngagement, 1), 0, 1);
  const eff = clamp(toFinite(efficiency, 0.88), 0.1, 1.0);
  return tEng * g * fd * clutch * eff;
}

/**
 * Split axle torque between left and right wheels based on differential type:
 * 'open', 'locked', or 'lsd' (limited slip).
 */
export function distributeDifferentialTorque({
  totalTorqueNm = 0,
  leftWheelSpeedRadS = 0,
  rightWheelSpeedRadS = 0,
  type = 'open',
  lsdLockFactor = 0.4,
}) {
  const total = toFinite(totalTorqueNm, 0);
  const wl = toFinite(leftWheelSpeedRadS, 0);
  const wr = toFinite(rightWheelSpeedRadS, 0);
  const diff = wl - wr;

  if (type === 'locked') {
    return { leftTorqueNm: total * 0.5, rightTorqueNm: total * 0.5 };
  }

  if (type === 'lsd') {
    const lock = clamp(toFinite(lsdLockFactor, 0.4), 0, 1);
    const bias = clamp(Math.tanh(diff * 0.25) * lock * 0.5, -0.45, 0.45);
    return {
      leftTorqueNm: total * (0.5 - bias),
      rightTorqueNm: total * (0.5 + bias),
    };
  }

  // Open differential splits torque 50/50 under steady grip.
  return { leftTorqueNm: total * 0.5, rightTorqueNm: total * 0.5 };
}
