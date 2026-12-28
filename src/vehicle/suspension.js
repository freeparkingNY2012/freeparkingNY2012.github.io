// Drive America — spring/damper suspension (task 4.1.4.1).
// Per-wheel spring/damper with travel limits, bump response, and load
// transfer integration. DOM-free physics; no steering interaction yet.
DA.vehicleSuspension = (function () {
  "use strict";

  const DEFAULTS = {
    springRate: 35000,   // N/m
    damperRate: 3000,    // N·s/m
    restLength: 0.25,    // m
    maxCompression: 0.22, // m (downward travel)
    maxExtension: 0.20,   // m (upward travel)
    unsprungMass: 40,    // kg
  };

  // Create a suspension model for one wheel.
  function createSuspension(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      springRate: p.springRate,
      damperRate: p.damperRate,
      restLength: p.restLength,
      maxCompression: p.maxCompression,
      maxExtension: p.maxExtension,
      unsprungMass: p.unsprungMass,
      // Per-wheel state.
      displacement: 0,   // from rest, positive = extension
      velocity: 0,        // m/s
    };
  }

  // Clamp the wheel to its travel limits.
  function clampTravel(susp) {
    const min = -susp.maxCompression;
    const max = susp.maxExtension;
    if (susp.displacement < min) susp.displacement = min;
    if (susp.displacement > max) susp.displacement = max;
    return susp;
  }

  // Spring force at a displacement from rest (Hooke's law).
  function springForce(displacement, susp) {
    return -susp.springRate * displacement;
  }

  // Damper force from velocity (viscous).
  function damperForce(velocity, susp) {
    return -susp.damperRate * velocity;
  }

  // Total suspension force: spring + damper.
  function suspensionForce(displacement, velocity, susp) {
    return springForce(displacement, susp) + damperForce(velocity, susp);
  }

  // Step response: apply a sudden road displacement and integrate one
  // timestep with semi-implicit Euler. Returns the updated state.
  function step(susp, roadDisplacement, dt) {
    // The wheel target follows the road; the spring pulls toward rest
    // relative to the road height.
    const target = roadDisplacement;
    // Forces on the unsprung mass: spring/damper toward rest relative to
    // the road surface.
    const relDisp = susp.displacement - target;
    const relVel = susp.velocity;
    const force = suspensionForce(relDisp, relVel, susp);
    // Semi-implicit Euler integration.
    const accel = force / susp.unsprungMass;
    susp.velocity += accel * dt;
    susp.displacement += susp.velocity * dt;
    clampTravel(susp);
    return susp;
  }

  // Compute load transfer distribution to the four wheels from the mass
  // model and current acceleration. Returns per-wheel vertical load
  // adjustments from the suspension perspective (front/rear split).
  function loadTransferSplit(massModel, accel) {
    const lt = DA.vehicleMass.loadTransfer(massModel, accel);
    return {
      frontLeft: lt.front / 2,
      frontRight: lt.front / 2,
      rearLeft: lt.rear / 2,
      rearRight: lt.rear / 2,
    };
  }

  // Build a set of suspensions for all four wheels.
  function createWheels(params) {
    return {
      frontLeft: createSuspension(params),
      frontRight: createSuspension(params),
      rearLeft: createSuspension(params),
      rearRight: createSuspension(params),
    };
  }

  return {
    DEFAULTS,
    createSuspension,
    clampTravel,
    springForce,
    damperForce,
    suspensionForce,
    step,
    loadTransferSplit,
    createWheels,
  };
})();
