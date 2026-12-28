/**
 * Task 4.1.6.1 — Engine torque/power curves, RPM behavior, rev limiter, and engine braking.
 * Requirements: PHY-0050 series (engine)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/**
 * Interpolate torque from a sorted array of [rpm, torqueNm] points.
 */
export function sampleTorqueCurve(curve, rpm) {
  if (!Array.isArray(curve) || curve.length === 0) return 0;
  const r = toFinite(rpm, 0);
  if (r <= curve[0][0]) return Math.max(0, curve[0][1]);
  for (let i = 1; i < curve.length; i++) {
    const [r0, t0] = curve[i - 1];
    const [r1, t1] = curve[i];
    if (r <= r1) {
      const span = Math.max(1, r1 - r0);
      const t = (r - r0) / span;
      return Math.max(0, t0 + (t1 - t0) * t);
    }
  }
  return Math.max(0, curve[curve.length - 1][1]);
}

/**
 * Step engine RPM and output torque including rev limiter and engine braking.
 */
export function stepEngine(state, {
  throttle = 0,
  targetRpmFromWheels = null,
  idleRpm = 800,
  redlineRpm = 7200,
  limiterCutRpm = 7350,
  peakTorqueNm = 500,
  curve = null,
  engineBrakeCoeff = 0.012,
  dt = 1 / 120,
}) {
  const stepDt = clamp(toFinite(dt, 1 / 120), 1e-5, 0.05);
  const thr = clamp(toFinite(throttle, 0), 0, 1);
  const idle = Math.max(400, toFinite(idleRpm, 800));
  const redline = Math.max(idle + 500, toFinite(redlineRpm, 7200));
  const cut = Math.max(redline, toFinite(limiterCutRpm, redline + 150));

  let rpm = toFinite(state.rpm, idle);
  const freeTarget = idle + thr * (cut - idle);
  const target = targetRpmFromWheels !== null && Number.isFinite(targetRpmFromWheels)
    ? Math.max(idle, targetRpmFromWheels)
    : freeTarget;

  rpm += clamp(target - rpm, -5500 * stepDt, 6200 * stepDt);
  const limiterActive = rpm >= redline;
  rpm = clamp(rpm, idle, cut);

  const baseTorque = curve
    ? sampleTorqueCurve(curve, rpm)
    : peakTorqueNm * (0.62 + 0.38 * Math.sin(clamp((rpm - idle) / (redline - idle), 0, 1) * Math.PI * 0.86));

  let torqueNm = baseTorque * thr;
  if (limiterActive) torqueNm *= 0.1;

  // Engine braking opposes rotation when off throttle
  const brakeTorqueNm = (1 - thr) * rpm * Math.max(0, toFinite(engineBrakeCoeff, 0.012));
  torqueNm -= brakeTorqueNm;

  state.rpm = rpm;
  state.torqueNm = torqueNm;
  state.limiterActive = limiterActive;
  state.powerKw = (torqueNm * rpm) / 9548.8;
  return state;
}
