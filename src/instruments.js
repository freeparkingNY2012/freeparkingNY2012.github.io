// Pure dashboard instrument mapping helpers (Task 3.2.2.1 / VEH-003).
// Zero DOM / Three.js dependencies so they are directly unit-tested in Node.

export function clamp01(v) {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function formatGearLabel(gear) {
  if (gear === -1 || gear === 'R') return 'R';
  if (gear === 0 || gear === 'N' || gear === null || gear === undefined) return 'N';
  if (typeof gear === 'number' && Number.isFinite(gear) && gear > 0) {
    return String(Math.floor(gear));
  }
  return 'N';
}

export function mapDashboardInstruments(state = {}, spec = {}) {
  const speedMps = Math.max(0, Number(state.speed) || 0);
  const speedMph = speedMps * 2.23693629;
  const maxMph = Math.max(60, Number(spec.maxSpeedMph) || 200);
  const speedFrac = clamp01(speedMph / maxMph);

  const rpm = Math.max(0, Number(state.rpm) || 0);
  const redlineRpm = Math.max(3000, Number(spec.redline) || Number(spec.redlineRpm) || 7000);
  const rpmFrac = clamp01(rpm / redlineRpm);
  const redline = rpm >= redlineRpm * 0.90;

  return {
    speedMph,
    speedFrac,
    rpm,
    rpmFrac,
    gearLabel: formatGearLabel(state.gear),
    redline,
    absWarning: !!state.absActive,
    tcsWarning: !!state.tcsActive || !!state.tcActive,
  };
}
