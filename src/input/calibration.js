/**
 * Input axis calibration: dead-zone, saturation, inversion, and expo curve.
 * Requirements: SPEC §8 (Controls & peripherals)
 * Pure DOM-free module.
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function applyAxisCalibration(rawValue, {
  deadzone = 0.08,
  saturation = 1.0,
  expo = 1.0,
  invert = false,
  bipolar = true,
} = {}) {
  if (!Number.isFinite(rawValue)) return 0;
  let v = invert ? -rawValue : rawValue;
  const dz = clamp(deadzone, 0, 0.45);
  const sat = clamp(saturation, dz + 0.05, 1.0);
  const curve = Math.max(0.4, Math.min(4.0, expo));

  if (bipolar) {
    v = clamp(v, -1, 1);
    const mag = Math.abs(v);
    if (mag <= dz) return 0;
    const norm = clamp((mag - dz) / (sat - dz), 0, 1);
    return Math.sign(v) * Math.pow(norm, curve);
  }

  v = clamp(v, 0, 1);
  if (v <= dz) return 0;
  const norm = clamp((v - dz) / (sat - dz), 0, 1);
  return Math.pow(norm, curve);
}
