// Drive America — cockpit instrument mapping (task 3.2.2.1, VEH-003).
// Pure physics -> instrument conversions used by both the HUD and the 3D
// cockpit interior: normalised needle fractions, gear labels (R/N/1..n) and
// warning flags. Ported from the v0.1.7 three.js lineage into the canonical
// dependency-free module set (ADR-0003). DOM-free.
DA.cockpit = (function () {
  "use strict";

  const SPEED_MAX_MPH = 160;
  const DEFAULT_REDLINE_RPM = 6500;
  const DEFAULT_MAX_RPM = 8000;
  const SWEEP_MIN = -2.18; // radians, needle rest position (-125 deg)
  const SWEEP_MAX = 2.18;  // radians, full-scale deflection (+125 deg)

  function clamp01(v) {
    if (!isFinite(v)) return 0;
    return Math.max(0, Math.min(1, v));
  }

  function gearLabel(gear) {
    if (gear === -1 || gear === "R") return "R";
    if (gear === 0 || gear === "N" || gear === null || gear === undefined) return "N";
    if (typeof gear === "number" && isFinite(gear)) return String(Math.max(1, Math.round(gear)));
    return String(gear);
  }

  // Maps live simulation telemetry into instrument values.
  // state: { speedMps, rpm, gear, redlineRpm, maxRpm, maxSpeedMph, brake }
  function mapCockpitInstruments(state) {
    const s = state || {};
    const speedMps = isFinite(s.speedMps) ? Math.abs(s.speedMps) : 0;
    const speedMph = speedMps * 2.2369362920544;
    const maxSpeedMph = isFinite(s.maxSpeedMph) && s.maxSpeedMph > 0 ? s.maxSpeedMph : SPEED_MAX_MPH;
    const rpm = isFinite(s.rpm) ? Math.max(0, s.rpm) : 0;
    const redlineRpm = isFinite(s.redlineRpm) && s.redlineRpm > 0 ? s.redlineRpm : DEFAULT_REDLINE_RPM;
    const maxRpm = isFinite(s.maxRpm) && s.maxRpm >= redlineRpm ? s.maxRpm : Math.max(DEFAULT_MAX_RPM, redlineRpm);

    const speedFrac = clamp01(speedMph / maxSpeedMph);
    const rpmFrac = clamp01(rpm / maxRpm);
    return {
      speedMph: speedMph,
      speedKmh: speedMps * 3.6,
      speedFrac: speedFrac,
      rpm: rpm,
      rpmFrac: rpmFrac,
      redline: rpm >= redlineRpm * 0.96,
      brakeOn: (isFinite(s.brake) ? s.brake : 0) > 0.05,
      gear: gearLabel(s.gear),
      speedNeedleRad: SWEEP_MIN + (SWEEP_MAX - SWEEP_MIN) * speedFrac,
      rpmNeedleRad: SWEEP_MIN + (SWEEP_MAX - SWEEP_MIN) * rpmFrac,
    };
  }

  return { SPEED_MAX_MPH, DEFAULT_REDLINE_RPM, DEFAULT_MAX_RPM, clamp01, gearLabel, mapCockpitInstruments };
})();
