// Drive America — tire force model (task 4.1.3.1).
// Slip angle/ratio computation, grip curves, load sensitivity, and
// combined slip. DOM-free physics; no temperature/wear in this task.
DA.vehicleTires = (function () {
  "use strict";

  // Default tire parameters.
  const DEFAULTS = {
    friction: 1.0,        // normalized grip (asphalt ~1.0)
    stiffness: 12.0,      // cornering stiffness, normalized
    peakGrip: 1.0,        // peak lateral grip coefficient
    loadSensitivity: 0.5, // how quickly peak grip falls with load
    muLongitudinal: 1.0,  // longitudinal friction coefficient
  };

  // Slip ratio: 0 = free rolling, 1 = locked wheel.
  // wheelSpeed: angular speed of the wheel at the contact patch (m/s).
  // vehicleSpeed: forward speed of the vehicle (m/s).
  // Convention: positive slip = wheel rotating slower than the vehicle
  // (braking regime); negative slip = wheel over-spinning (acceleration).
  function slipRatio(wheelSpeed, vehicleSpeed) {
    if (Math.abs(vehicleSpeed) < 1e-9) {
      return vehicleSpeed === 0 ? 0 : 1;
    }
    return (vehicleSpeed - wheelSpeed) / Math.abs(vehicleSpeed);
  }

  // Slip angle: difference between the wheel's heading direction and the
  // actual velocity direction, in radians.
  function slipAngle(wheelHeading, velocityDir) {
    return wheelHeading - velocityDir;
  }

  // Grip curve: the maximum lateral force available at a given slip angle.
  // Uses a sine-based friction circle model: force peaks at a critical
  // slip angle then falls off.
  function gripCurve(slip, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    // Normalize slip to a signed magnitude.
    const a = Math.abs(slip);
    // Critical slip angle where grip peaks.
    const alphaCrit = 0.15; // ~8.6 degrees
    if (a <= alphaCrit) {
      return p.peakGrip * (a / alphaCrit);
    }
    // Beyond the peak: grip falls off with the sine model.
    const t = a / alphaCrit;
    return p.peakGrip * (1 / t) * Math.cos((Math.PI / 2) * (1 - 1 / t));
  }

  // Load sensitivity: peak grip decreases as tire load grows beyond the
  // reference load. Follows a 1/(1 + k*x) falloff.
  function loadSensitivityGrip(load, referenceLoad, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const k = p.loadSensitivity;
    const x = Math.max(0, (load - referenceLoad) / referenceLoad);
    return p.peakGrip / (1 + k * x);
  }

  // Longitudinal force from slip ratio: bounded by the friction circle.
  // Combines the friction coefficient and load sensitivity.
  function longitudinalForce(slip, load, referenceLoad, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const grip = loadSensitivityGrip(load, referenceLoad, p);
    // Force rises linearly with slip until it saturates at grip * mu.
    const s = Math.min(1, Math.abs(slip));
    const force = p.muLongitudinal * grip * s;
    return slip >= 0 ? force : -force;
  }

  // Lateral force from slip angle with load sensitivity.
  function lateralForce(slipAngleValue, load, referenceLoad, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const grip = loadSensitivityGrip(load, referenceLoad, p);
    const curve = gripCurve(slipAngleValue, p);
    const magnitude = curve * grip;
    return slipAngleValue >= 0 ? magnitude : -magnitude;
  }

  // Combined slip: longitudinal and lateral forces share the friction
  // circle. Scale both down so the combined magnitude never exceeds the
  // circle's radius (the load-sensitive grip).
  function combinedSlip(slipRatioValue, slipAngleValue, load, referenceLoad, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const grip = loadSensitivityGrip(load, referenceLoad, p);
    const longF = longitudinalForce(slipRatioValue, load, referenceLoad, p);
    const latF = lateralForce(slipAngleValue, load, referenceLoad, p);
    const combined = Math.hypot(longF, latF);
    if (combined <= grip || combined < 1e-12) {
      return { longitudinal: longF, lateral: latF, scaled: false };
    }
    // Scale down to the friction circle boundary.
    const scale = grip / combined;
    return {
      longitudinal: longF * scale,
      lateral: latF * scale,
      scaled: true,
    };
  }

  // Normalize slip ratio to [-1, 1] regardless of input range.
  function normalizeSlipRatio(slip) {
    return Math.max(-1, Math.min(1, slip));
  }

  return {
    DEFAULTS,
    slipRatio,
    slipAngle,
    gripCurve,
    loadSensitivityGrip,
    longitudinalForce,
    lateralForce,
    combinedSlip,
    normalizeSlipRatio,
  };
})();
