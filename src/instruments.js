// Pure cockpit-instrument mapping helpers (task 3.2.2.1, issue #9).
// No three.js, no DOM — fully unit-testable. Converts real physics state
// (rpm / speed / gear / brakeTemp / slip / steering) into gauge fractions,
// needle angles, gear labels and warning flags for the 3D cockpit and HUD.

export function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

// Fraction of the tachometer sweep: 0 at idle, 1 at/above redline.
export function rpmFraction(rpm, spec) {
  const idle = spec.idleRpm ?? 700;
  const red = spec.redlineRpm ?? 6500;
  if (!(red > idle)) return 0;
  return clamp01((rpm - idle) / (red - idle));
}

// Fraction of the speedometer sweep. maxKph defaults to a plausible
// instrument maximum; callers may pass a per-vehicle value.
export function speedFraction(speedKphAbs, maxKph = 260) {
  if (!(maxKph > 0)) return 0;
  return clamp01(Math.abs(speedKphAbs) / maxKph);
}

// Gauge needle angle (radians, rotation about the gauge face normal):
// fraction 0 -> minAngle, 1 -> maxAngle. Default sweep is the classic
// 240-degree instrument (from -120deg to +120deg).
export function needleAngle(fraction, minAngle = -2.094, maxAngle = 2.094) {
  return minAngle + clamp01(fraction) * (maxAngle - minAngle);
}

// Gear display label, matching the HUD conversion in src/main.js:
// reverse -> 'R', neutral -> 'N', automatic shows the D-range gear,
// manual shows the plain gear number.
export function gearLabel(gear, manualShift = false) {
  if (gear === -1) return 'R';
  if (gear === 0 || gear == null) return 'N';
  return manualShift ? String(gear) : 'D' + gear;
}

// Steering-wheel display angle for a -1..1 steer input (rad). Full lock
// on a typical car is ~540 degrees total, i.e. about +/-2.7 rad at the
// wheel for a +/-0.55 rad road-wheel command; we map the normalised
// input directly so the wheel tracks the driver's hands 1:1 in feel.
export function steeringWheelAngle(steer) {
  const s = Math.max(-1, Math.min(1, steer || 0));
  return s * 2.7;
}

// Warning flags driven by physics state (never decorative constants).
export function warningFlags(state, spec) {
  const red = spec.redlineRpm ?? 6500;
  return {
    redline: (state.rpm || 0) > red * 0.9,
    brakeHot: (state.brakeTemp || 0) > 0.75,
    tractionLoss: (state.slip || 0) > 0.45,
    reversing: state.gear === -1,
  };
}

// One-shot snapshot used by both the 3D cockpit needles and (optionally)
// HUD widgets. speedKph is signed; the gauge uses magnitude.
export function instrumentState(state, spec, opts = {}) {
  const rpmF = rpmFraction(state.rpm || 0, spec);
  const spdKph = Math.abs(state.speed || 0) * 3.6;
  const spdF = speedFraction(spdKph, opts.maxSpeedKph ?? 260);
  return {
    rpmFraction: rpmF,
    rpmAngle: needleAngle(rpmF),
    speedFraction: spdF,
    speedAngle: needleAngle(spdF),
    speedKph: spdKph,
    gear: gearLabel(state.gear, !!opts.manualShift),
    gearValue: state.gear ?? 0,
    wheelAngle: steeringWheelAngle(state.steering || 0),
    warnings: warningFlags(state, spec),
  };
}
