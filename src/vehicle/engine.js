// Drive America — engine torque curves and throttle behavior (task 4.1.6.1).
// Torque/power curves, RPM behavior, rev limiter, throttle response, and
// engine braking. DOM-free; no transmission in this task.
DA.vehicleEngine = (function () {
  "use strict";

  // Default torque curve: [rpm, torque (N·m)] points forming a naturally
  // aspirated-like curve that peaks in the mid-range.
  const DEFAULT_TORQUE_CURVE = [
    [1000, 180],
    [2500, 260],
    [4000, 300],
    [5500, 310],
    [6500, 285],
  ];

  const DEFAULTS = {
    torqueCurve: DEFAULT_TORQUE_CURVE,
    redlineRpm: 6800,     // rev limiter
    idleRpm: 800,
    throttleResponse: 3.0, // how quickly throttle tracks the target (1/s)
    engineBraking: 0.25,   // deceleration torque fraction when off throttle
    frictionLoss: 15,      // N·m lost to internal friction
  };

  // Linear interpolation along the torque curve.
  function interpolateCurve(curve, rpm) {
    const points = curve.length ? curve : DEFAULT_TORQUE_CURVE;
    if (rpm <= points[0][0]) return points[0][1];
    if (rpm >= points[points.length - 1][0]) return points[points.length - 1][1];
    for (let i = 1; i < points.length; i++) {
      if (rpm <= points[i][0]) {
        const [r0, t0] = points[i - 1];
        const [r1, t1] = points[i];
        const t = (rpm - r0) / (r1 - r0);
        return t0 + (t1 - t0) * t;
      }
    }
    return points[points.length - 1][1];
  }

  // Create an engine model from parameters.
  function createEngine(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      torqueCurve: p.torqueCurve.map((pt) => [pt[0], pt[1]]),
      redlineRpm: p.redlineRpm,
      idleRpm: p.idleRpm,
      throttleResponse: p.throttleResponse,
      engineBraking: p.engineBraking,
      frictionLoss: p.frictionLoss,
      rpm: p.idleRpm,
      throttle: 0,      // 0..1
      targetThrottle: 0, // 0..1
    };
  }

  // Torque output at an RPM and throttle: curve value scaled by throttle,
  // minus friction losses, clamped to non-negative.
  function torqueAt(engine, rpm, throttle) {
    const curveTorque = interpolateCurve(engine.torqueCurve, rpm);
    return Math.max(0, curveTorque * throttle - engine.frictionLoss);
  }

  // Power from torque and RPM: P = T * ω (ω in rad/s).
  function powerAt(engine, rpm, throttle) {
    const t = torqueAt(engine, rpm, throttle);
    const omega = (rpm * 2 * Math.PI) / 60;
    return t * omega;
  }

  // Rev limiter: clamp RPM to the redline.
  function clampRpm(engine, rpm) {
    return Math.max(engine.idleRpm, Math.min(engine.redlineRpm, rpm));
  }

  // Advance the engine one step: throttle tracks the target, RPM responds
  // to the net torque (drive torque minus load). Semi-implicit integration
  // with a simplified rotational dynamics model.
  // driveTorque: torque applied by the drivetrain (N·m, negative = load).
  // inertia: rotational inertia (kg·m^2).
  function step(engine, targetThrottle, driveTorque, inertia, dt) {
    // Throttle response: exponential approach to the target.
    const rate = engine.throttleResponse;
    const t = 1 - Math.exp(-rate * dt);
    engine.throttle += (Math.max(0, Math.min(1, targetThrottle)) - engine.throttle) * t;

    // Net torque: engine torque at the throttle, minus drivetrain load.
    const engineTorque = torqueAt(engine, engine.rpm, engine.throttle);
    const net = engineTorque + driveTorque;

    // Rotational acceleration: alpha = net / inertia.
    const alpha = net / Math.max(1e-6, inertia);
    engine.rpm += alpha * 60 / (2 * Math.PI) * dt;
    engine.rpm = clampRpm(engine, engine.rpm);
    return engine;
  }

  // Engine braking torque when the throttle is released: a fraction of
  // the friction/compression torque, opposing motion.
  function engineBrakingTorque(engine, rpm) {
    if (engine.throttle > 0.05) return 0;
    // Braking torque grows with RPM, capped.
    const base = interpolateCurve(engine.torqueCurve, rpm) * engine.engineBraking;
    return -Math.max(0, base);
  }

  // Power curve: [rpm, power (W)] sampled points for analysis.
  function powerCurve(engine, samples) {
    const n = samples || 10;
    const out = [];
    const lo = engine.idleRpm;
    const hi = engine.redlineRpm;
    for (let i = 0; i <= n; i++) {
      const rpm = lo + ((hi - lo) * i) / n;
      out.push([rpm, powerAt(engine, rpm, 1)]);
    }
    return out;
  }

  return {
    DEFAULT_TORQUE_CURVE,
    DEFAULTS,
    createEngine,
    interpolateCurve,
    torqueAt,
    powerAt,
    clampRpm,
    step,
    engineBrakingTorque,
    powerCurve,
  };
})();
