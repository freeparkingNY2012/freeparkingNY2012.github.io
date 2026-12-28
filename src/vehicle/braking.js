/**
 * Task 4.1.8.1 — Braking force distribution, ABS modulation, and brake fade.
 * Requirements: PHY-0120 series (braking)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Compute front/rear braking force with brake bias, fade factor from disc temperature,
 * and optional ABS clamping based on available tire traction.
 */
export function computeBrakeForces({
  brakeInput = 0,
  handbrake = false,
  maxBrakeForceN = 16000,
  frontBias = 0.62,
  frontLoadN = 8000,
  rearLoadN = 7000,
  mu = 1.0,
  discTempC = 120,
  absEnabled = true,
}) {
  const input = clamp(toFinite(brakeInput, 0), 0, 1);
  const bias = clamp(toFinite(frontBias, 0.62), 0.3, 0.85);
  const maxF = Math.max(0, toFinite(maxBrakeForceN, 16000));
  const grip = Math.max(0.05, toFinite(mu, 1.0));
  const temp = toFinite(discTempC, 120);

  // Fade factor: full bite up to 450 C, gradually loses effectiveness above 450 C
  const fade = temp <= 450 ? 1.0 : clamp(1.0 - (temp - 450) / 700, 0.52, 1.0);

  let frontBrakeN = input * maxF * bias * fade;
  let rearBrakeN = input * maxF * (1 - bias) * fade;
  if (handbrake) {
    rearBrakeN += maxF * 0.45;
  }

  const maxFrontGripN = Math.max(0, toFinite(frontLoadN, 0)) * grip;
  const maxRearGripN = Math.max(0, toFinite(rearLoadN, 0)) * grip;

  let frontAbsActive = false;
  let rearAbsActive = false;

  if (frontBrakeN > maxFrontGripN) {
    if (absEnabled) {
      frontBrakeN = maxFrontGripN * 0.96;
      frontAbsActive = true;
    } else {
      frontBrakeN = maxFrontGripN * 0.82;
    }
  }

  if (rearBrakeN > maxRearGripN) {
    if (absEnabled) {
      rearBrakeN = maxRearGripN * 0.96;
      rearAbsActive = true;
    } else {
      rearBrakeN = maxRearGripN * 0.82;
    }
  }

  return {
    frontBrakeN,
    rearBrakeN,
    totalBrakeN: frontBrakeN + rearBrakeN,
    fade,
    frontAbsActive,
    rearAbsActive,
  };
}
