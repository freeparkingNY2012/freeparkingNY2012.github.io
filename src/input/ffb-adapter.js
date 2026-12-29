/**
 * Force feedback signal synthesis and hardware capability adapter.
 * Requirements: SPEC §6.14 (Force feedback & peripheral simulation), MASTER_PROMPT §3.7
 * Pure DOM-free module. Honestly distinguishes rumble from true steering torque.
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function detectFfbCapabilities(env = {}) {
  const hasWebHID = Boolean(env.hasWebHID);
  const hasGamepadRumble = Boolean(env.hasGamepadRumble);
  return {
    hasWebHID,
    hasGamepadRumble,
    supportsTrueSteeringTorque: hasWebHID,
    supportsRumbleOnly: !hasWebHID && hasGamepadRumble,
    mode: hasWebHID ? 'webhid-torque' : hasGamepadRumble ? 'gamepad-rumble' : 'none',
  };
}

/**
 * Compute bounded normalized steering torque [-1, 1] and rumble [0, 1]
 * from physics telemetry (self-aligning torque, slip, road surface, impact).
 */
export function computeFfbOutput({
  selfAligningTorqueNm = 0,
  maxTorqueNm = 20,
  slipRatio = 0,
  surface = 'asphalt',
  impactStrength = 0,
  speedMs = 0,
  ffbGain = 1.0,
} = {}) {
  const gain = clamp(ffbGain, 0, 2.0);
  const satNorm = clamp(selfAligningTorqueNm / Math.max(1, maxTorqueNm), -1, 1);

  const surfaceRoughness =
    surface === 'gravel' || surface === 'sand' ? 0.45 :
    surface === 'grass' ? 0.35 :
    surface === 'shoulder' ? 0.25 : 0.0;

  const speedScale = clamp(Math.abs(speedMs) / 20, 0, 1);
  const rumble = clamp(
    (Math.abs(slipRatio) * 0.65 + surfaceRoughness * speedScale + clamp(impactStrength, 0, 1)) * gain,
    0,
    1
  );

  const torqueNorm = clamp(satNorm * gain, -1, 1);

  return { torqueNorm, rumble };
}
