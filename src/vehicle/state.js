// Drive America — vehicle state and parameter system (task 4.1.1.1).
// Vehicle parameters (mass, geometry, powertrain), simulation state
// (position, velocity, rotation), and a telemetry buffer. DOM-free data
// model; no physics integration yet.
DA.vehicleState = (function () {
  "use strict";

  const DEFAULTS = {
    mass: 1500,               // kg
    length: 4.6,              // m
    width: 1.9,               // m
    height: 1.4,              // m
    wheelbase: 2.7,           // m
    trackWidth: 1.6,          // m
    enginePower: 150,         // kW
    engineTorque: 300,        // N·m
    gearRatios: [3.5, 2.2, 1.5, 1.0, 0.75, 0.55],
    finalDrive: 3.5,
    tireRadius: 0.34,         // m
    dragCoefficient: 0.32,
    frontalArea: 2.2,         // m^2
    rollingResistance: 0.012,
    maxSteerAngle: 0.6,       // rad (~34 deg)
  };

  // Parameter validation: reject non-physical or non-finite values.
  function validateParams(params) {
    const errors = [];
    const num = (key, min, max) => {
      const v = params[key];
      if (typeof v !== "number" || !Number.isFinite(v)) {
        errors.push(key + " must be a finite number");
      } else if (v < min || v > max) {
        errors.push(key + " must be within [" + min + ", " + max + "] (got " + v + ")");
      }
    };
    num("mass", 100, 20000);
    num("length", 1, 30);
    num("width", 0.5, 10);
    num("height", 0.5, 10);
    num("wheelbase", 0.5, 20);
    num("trackWidth", 0.5, 10);
    num("enginePower", 1, 5000);
    num("engineTorque", 1, 20000);
    num("tireRadius", 0.1, 2);
    num("dragCoefficient", 0.01, 1.5);
    num("frontalArea", 0.5, 20);
    num("rollingResistance", 0, 0.5);
    num("maxSteerAngle", 0, 2);
    if (!Array.isArray(params.gearRatios) || params.gearRatios.length === 0) {
      errors.push("gearRatios must be a non-empty array");
    } else {
      for (const g of params.gearRatios) {
        if (typeof g !== "number" || !Number.isFinite(g) || g <= 0) {
          errors.push("gearRatios entries must be positive finite numbers");
          break;
        }
      }
    }
    if (params.finalDrive !== undefined && (typeof params.finalDrive !== "number" || params.finalDrive <= 0)) {
      errors.push("finalDrive must be a positive number");
    }
    return errors;
  }

  // Create a validated parameter set, merged over defaults.
  function createParams(overrides) {
    const params = Object.assign({}, DEFAULTS, overrides || {});
    const errors = validateParams(params);
    if (errors.length) {
      throw new Error("Invalid vehicle parameters: " + errors.join("; "));
    }
    return params;
  }

  // Initialize simulation state from parameters.
  function createState(params) {
    const p = params || DEFAULTS;
    return {
      position: [0, 0, 0],
      velocity: [0, 0, 0],   // world-space m/s
      heading: 0,            // yaw, radians
      yawRate: 0,            // rad/s
      steerAngle: 0,         // front wheel steer, radians
      throttle: 0,           // 0..1
      brake: 0,              // 0..1
      gear: 1,               // 1-based
      speed: 0,              // scalar m/s
      wheelAngle: 0,         // accumulated wheel rotation, radians
      rpm: 0,
      fuel: 100,             // percent
      alive: true,
    };
  }

  // Telemetry buffer: ring buffer of sampled simulation values.
  class Telemetry {
    constructor(capacity) {
      this.capacity = capacity === undefined ? 600 : capacity;
      this._samples = [];
    }

    // Record a sample: fields are copied so callers cannot mutate history.
    record(sample) {
      this._samples.push(Object.assign({}, sample));
      if (this._samples.length > this.capacity) {
        this._samples.shift();
      }
      return this._samples.length;
    }

    samples() {
      return this._samples.slice();
    }

    latest() {
      return this._samples.length ? Object.assign({}, this._samples[this._samples.length - 1]) : null;
    }

    clear() {
      this._samples = [];
    }

    size() {
      return this._samples.length;
    }
  }

  // Build a telemetry sample from a vehicle state.
  function sampleOf(state, elapsed) {
    return {
      t: elapsed,
      position: state.position.slice(),
      speed: state.speed,
      heading: state.heading,
      yawRate: state.yawRate,
      steerAngle: state.steerAngle,
      throttle: state.throttle,
      brake: state.brake,
      gear: state.gear,
      rpm: state.rpm,
      fuel: state.fuel,
    };
  }

  // Reset a state in place back to the initial condition.
  function reset(state, params) {
    Object.assign(state, createState(params));
    return state;
  }

  return {
    DEFAULTS,
    validateParams,
    createParams,
    createState,
    sampleOf,
    reset,
    Telemetry,
  };
})();
