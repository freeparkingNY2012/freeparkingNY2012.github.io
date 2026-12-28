/**
 * Pure dashboard instrument mapping helpers for the hood/cockpit camera.
 * Drives gauge needles/bars strictly from real vehicle physics state.
 */

export const SPEED_MAX_MPH = 160;
export const DEFAULT_REDLINE_RPM = 6500;
export const DEFAULT_MAX_RPM = 8000;

export function clamp01(v) {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export function gearLabel(gear) {
  if (gear === -1 || gear === 'R') return 'R';
  if (gear === 0 || gear === 'N' || gear == null) return 'N';
  if (typeof gear === 'number' && Number.isFinite(gear)) return String(Math.max(1, Math.round(gear)));
  return String(gear);
}

/**
 * Maps physics telemetry into normalized instrument values and warning flags.
 * @param {{ speedMps?: number, rpm?: number, gear?: number|string, redlineRpm?: number, maxRpm?: number, maxSpeedMph?: number, brake?: number }} state
 */
export function mapCockpitInstruments(state = {}) {
  const speedMps = Number.isFinite(state.speedMps) ? Math.abs(state.speedMps) : 0;
  const speedMph = speedMps * 2.2369362920544;
  const maxSpeedMph = Number.isFinite(state.maxSpeedMph) && state.maxSpeedMph > 0
    ? state.maxSpeedMph
    : SPEED_MAX_MPH;

  const rpm = Number.isFinite(state.rpm) ? Math.max(0, state.rpm) : 0;
  const redlineRpm = Number.isFinite(state.redlineRpm) && state.redlineRpm > 0
    ? state.redlineRpm
    : DEFAULT_REDLINE_RPM;
  const maxRpm = Number.isFinite(state.maxRpm) && state.maxRpm >= redlineRpm
    ? state.maxRpm
    : Math.max(DEFAULT_MAX_RPM, redlineRpm);

  const speedFrac = clamp01(speedMph / maxSpeedMph);
  const rpmFrac = clamp01(rpm / maxRpm);
  const redline = rpm >= redlineRpm * 0.96;
  const brakeOn = (Number.isFinite(state.brake) ? state.brake : 0) > 0.05;

  // Sweep angle in radians for analog dial needles (-125° to +125°)
  const sweepMin = -2.18;
  const sweepMax = 2.18;
  const speedNeedleRad = sweepMin + (sweepMax - sweepMin) * speedFrac;
  const rpmNeedleRad = sweepMin + (sweepMax - sweepMin) * rpmFrac;

  return {
    speedMph,
    speedFrac,
    rpm,
    rpmFrac,
    redline,
    brakeOn,
    gear: gearLabel(state.gear),
    speedNeedleRad,
    rpmNeedleRad,
  };
}
