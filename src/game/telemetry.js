// DRIVE AMERICA — game/telemetry.js
// Telemetry and validation (SPEC §4.2 telemetry/validation, issue #290). Collects
// simulation metrics (speed, position, distance, damage, play time, frame timing)
// and validates that the simulation stays within sane bounds — no NaN/Inf, bounded
// speed, bounded position, no physics blowups. Deterministic and testable.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.telemetry = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Create a telemetry collector. Samples are accumulated and summarized.
  function createTelemetry(options) {
    options = options || {};
    const maxSamples = options.maxSamples || 600;
    const samples = [];
    let totalDistance = 0;
    let lastX = 0, lastZ = 0;
    let totalPlayTime = 0;
    let maxSpeed = 0;
    let maxDamage = 0;
    let frameCount = 0;
    let totalFrameTime = 0;

    return {
      // Record one simulation step. st = vehicle state, dt = step seconds.
      sample: function (st, dt, extra) {
        extra = extra || {};
        const speed = Math.hypot(st.vx || 0, st.vz || 0);
        const x = st.x || 0, z = st.z || 0;
        if (lastX !== null && lastZ !== null) {
          totalDistance += Math.hypot(x - lastX, z - lastZ);
        }
        lastX = x; lastZ = z;
        totalPlayTime += dt;
        if (speed > maxSpeed) maxSpeed = speed;
        const damage = extra.damage != null ? extra.damage : 0;
        if (damage > maxDamage) maxDamage = damage;
        frameCount++;
        totalFrameTime += dt;
        samples.push({
          t: totalPlayTime, x: x, z: z, vx: st.vx || 0, vz: st.vz || 0,
          speed: speed, damage: damage,
        });
        if (samples.length > maxSamples) samples.shift();
      },
      // Reset the collector (keeps nothing).
      reset: function () {
        samples.length = 0;
        totalDistance = 0; lastX = 0; lastZ = 0; totalPlayTime = 0;
        maxSpeed = 0; maxDamage = 0; frameCount = 0; totalFrameTime = 0;
      },
      // Summarize the collected metrics.
      summary: function () {
        return {
          frames: frameCount,
          playTime: totalPlayTime,
          distance: totalDistance,
          maxSpeed: maxSpeed,
          maxDamage: maxDamage,
          avgFrameTime: frameCount ? totalFrameTime / frameCount : 0,
          sampleCount: samples.length,
          last: samples.length ? samples[samples.length - 1] : null,
        };
      },
      // Access raw samples (for analysis).
      samples: function () { return samples.slice(); },
    };
  }

  // Validation thresholds for physics sanity.
  const BOUNDS = {
    maxSpeed: 120,       // m/s (~432 km/h) — beyond this is a physics blowup
    maxPosition: 50000,  // m — beyond this the vehicle escaped the world
    maxDamage: 1.0,
    maxSpeedVariance: 60, // m/s — sudden speed jump indicates a physics glitch
  };

  // Validate a single vehicle state. Returns a list of violation strings (empty = valid).
  function validateState(st, prevSt, extra) {
    extra = extra || {};
    const violations = [];
    const x = st.x, z = st.z, vx = st.vx, vz = st.vz;
    // finite checks
    if (!Number.isFinite(x) || !Number.isFinite(z)) violations.push('non-finite position');
    if (!Number.isFinite(vx) || !Number.isFinite(vz)) violations.push('non-finite velocity');
    if (!Number.isFinite(st.yaw)) violations.push('non-finite yaw');
    // bounds
    const speed = Math.hypot(vx || 0, vz || 0);
    if (speed > BOUNDS.maxSpeed) violations.push('speed above max: ' + speed);
    if (Math.abs(x) > BOUNDS.maxPosition || Math.abs(z) > BOUNDS.maxPosition)
      violations.push('position out of bounds');
    const damage = extra.damage != null ? extra.damage : 0;
    if (damage > BOUNDS.maxDamage + 1e-6) violations.push('damage above max: ' + damage);
    // speed variance (physics glitch detection)
    if (prevSt) {
      const prevSpeed = Math.hypot(prevSt.vx || 0, prevSt.vz || 0);
      if (Math.abs(speed - prevSpeed) > BOUNDS.maxSpeedVariance)
        violations.push('speed variance too high: ' + Math.abs(speed - prevSpeed));
    }
    return violations;
  }

  // Validate a full telemetry summary. Returns violations.
  function validateSummary(summary) {
    const violations = [];
    if (summary.maxSpeed > BOUNDS.maxSpeed) violations.push('maxSpeed exceeded');
    if (summary.maxDamage > BOUNDS.maxDamage + 1e-6) violations.push('maxDamage exceeded');
    if (summary.distance < 0) violations.push('negative distance');
    if (summary.playTime < 0) violations.push('negative playTime');
    if (summary.avgFrameTime <= 0 && summary.frames > 0) violations.push('non-positive frame time');
    return violations;
  }

  return {
    BOUNDS: BOUNDS,
    createTelemetry: createTelemetry,
    validateState: validateState,
    validateSummary: validateSummary,
  };
});
