// Drive America — aerodynamics (task 4.1.9.1).
// Passive drag/downforce from speed, aerodynamic balance, and slipstream
// effects. DOM-free physics; no active aero.
DA.vehicleAero = (function () {
  "use strict";

  const DEFAULTS = {
    dragCoefficient: 0.32,
    frontalArea: 2.2,       // m^2
    airDensity: 1.225,      // kg/m^3 at sea level
    downforceCoefficient: 0.12,
    balance: 0.0,           // -1 (nose-down) .. +1 (nose-up) aero balance
    slipstreamBoost: 0.15,  // fraction of drag reduction in a slipstream
    referenceSpeed: 50,     // m/s reference for normalization
  };

  // Create an aero model from parameters.
  function createAero(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      dragCoefficient: p.dragCoefficient,
      frontalArea: p.frontalArea,
      airDensity: p.airDensity,
      downforceCoefficient: p.downforceCoefficient,
      balance: p.balance,
      slipstreamBoost: p.slipstreamBoost,
      referenceSpeed: p.referenceSpeed,
    };
  }

  // Drag force magnitude (N): F = 0.5 * rho * Cd * A * v^2. The caller
  // applies the direction (opposing motion); the magnitude uses |v|.
  function dragForce(aero, speed) {
    const v = Math.abs(speed);
    return 0.5 * aero.airDensity * aero.dragCoefficient * aero.frontalArea * v * v;
  }

  // Downforce (N): grows with speed squared, directed into the ground.
  function downforce(aero, speed) {
    const v = Math.max(0, speed);
    return 0.5 * aero.airDensity * aero.downforceCoefficient * aero.frontalArea * v * v;
  }

  // Drag with slipstream reduction: when following another vehicle, the
  // effective drag coefficient drops. slipstream: 0 (none) .. 1 (full).
  function dragWithSlipstream(aero, speed, slipstream) {
    const s = Math.max(0, Math.min(1, slipstream));
    const cdf = aero.dragCoefficient * (1 - aero.slipstreamBoost * s);
    const v = Math.max(0, speed);
    return 0.5 * aero.airDensity * cdf * aero.frontalArea * v * v;
  }

  // Aerodynamic balance: the nose-down/nose-up pitching moment produced
  // by downforce at the balance point. Scaled by downforce magnitude.
  function pitchingMoment(aero, speed) {
    return downforce(aero, speed) * aero.balance;
  }

  // Lift force (N): upscale of downforce for vehicles with lift-oriented
  // aero; opposite sign convention to downforce.
  function liftForce(aero, speed) {
    return -downforce(aero, speed);
  }

  // Normalized drag coefficient for tuning UI (0..1 of reference).
  function normalizedDrag(aero, speed) {
    const ref = dragForce(aero, aero.referenceSpeed);
    if (ref <= 0) return 0;
    return Math.min(1, dragForce(aero, speed) / ref);
  }

  // Stability check: forces must remain finite at all speeds.
  function isStable(aero, speed) {
    const d = dragForce(aero, speed);
    const dn = downforce(aero, speed);
    return Number.isFinite(d) && Number.isFinite(dn) && d >= 0 && dn >= 0;
  }

  return {
    DEFAULTS,
    createAero,
    dragForce,
    downforce,
    dragWithSlipstream,
    pitchingMoment,
    liftForce,
    normalizedDrag,
    isStable,
  };
})();
