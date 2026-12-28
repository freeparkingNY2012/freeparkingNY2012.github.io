// Drive America — telemetry recording and physics validation (task 4.2.2.1).
// Telemetry stream from a simulation, invariant checks over recorded
// samples, and regression scenario definitions. DOM-free; no UI yet.
DA.vehicleTelemetry = (function () {
  "use strict";

  // Fields recorded for every telemetry sample.
  const FIELDS = [
    "t", "position", "speed", "heading", "yawRate", "steerAngle",
    "throttle", "brake", "gear", "rpm", "fuel",
    "engineTemp", "brakeTemp", "tireTemp", "damage",
  ];

  // Build a full telemetry sample from a simulation state.
  function sampleOf(sim) {
    const s = sim.state;
    return {
      t: sim.simTime,
      position: s.position.slice(),
      speed: s.speed,
      heading: s.heading,
      yawRate: s.yawRate,
      steerAngle: s.steerAngle,
      throttle: s.throttle,
      brake: s.brake,
      gear: s.gear,
      rpm: s.rpm,
      fuel: s.fuel,
      engineTemp: sim.thermal.engine.temperature,
      brakeTemp: sim.thermal.brakes.temperature,
      tireTemp: sim.thermal.tires.temperature,
      damage: sim.collision.damage,
    };
  }

  // A telemetry stream: records samples and provides queries.
  class TelemetryStream {
    constructor(capacity) {
      this.capacity = capacity === undefined ? 10000 : capacity;
      this._samples = [];
    }

    // Record a sample from a simulation (or an explicit sample object).
    record(simOrSample) {
      const sample = simOrSample && simOrSample.state ? sampleOf(simOrSample) : simOrSample;
      this._samples.push(sample);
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

  // Invariant checks over a recorded telemetry stream. Each check returns
  // a list of violations; an empty list means the invariant holds.
  const INVARIANTS = {
    // Speed must never be negative or NaN.
    speedNonNegative(samples) {
      const bad = [];
      for (const s of samples) {
        if (!Number.isFinite(s.speed) || s.speed < -1e-9) bad.push({ t: s.t, value: s.speed });
      }
      return bad;
    },

    // Position must be finite and finite-distance from the origin bound.
    positionFinite(samples, maxDistance) {
      const bad = [];
      for (const s of samples) {
        if (!Number.isFinite(s.position[0]) || !Number.isFinite(s.position[2])) {
          bad.push({ t: s.t, value: s.position });
        } else if (maxDistance !== undefined) {
          const dist = Math.hypot(s.position[0], s.position[2]);
          if (dist > maxDistance) bad.push({ t: s.t, value: dist });
        }
      }
      return bad;
    },

    // Damage must be bounded within [0, 1].
    damageBounded(samples) {
      const bad = [];
      for (const s of samples) {
        if (!Number.isFinite(s.damage) || s.damage < -1e-9 || s.damage > 1 + 1e-9) {
          bad.push({ t: s.t, value: s.damage });
        }
      }
      return bad;
    },

    // Throttle and brake must be within [0, 1].
    controlsBounded(samples) {
      const bad = [];
      for (const s of samples) {
        if (!(s.throttle >= 0 && s.throttle <= 1) || !(s.brake >= 0 && s.brake <= 1)) {
          bad.push({ t: s.t, throttle: s.throttle, brake: s.brake });
        }
      }
      return bad;
    },

    // Steer angle must stay within the lock limits.
    steerBounded(samples, maxSteer) {
      const bad = [];
      const limit = maxSteer === undefined ? 0.6 : maxSteer;
      for (const s of samples) {
        if (!Number.isFinite(s.steerAngle) || Math.abs(s.steerAngle) > limit + 1e-9) {
          bad.push({ t: s.t, value: s.steerAngle });
        }
      }
      return bad;
    },

    // Temperatures must be finite and non-negative.
    temperaturesFinite(samples) {
      const bad = [];
      for (const s of samples) {
        for (const key of ["engineTemp", "brakeTemp", "tireTemp"]) {
          if (!Number.isFinite(s[key]) || s[key] < -1e-9) {
            bad.push({ t: s.t, key, value: s[key] });
          }
        }
      }
      return bad;
    },
  };

  // Run a set of invariants over a stream and return a summary.
  function runInvariants(samples, selected) {
    const keys = selected || Object.keys(INVARIANTS);
    const results = {};
    let allPassed = true;
    for (const key of keys) {
      if (!INVARIANTS[key]) continue;
      const violations = INVARIANTS[key](samples);
      results[key] = violations;
      if (violations.length) allPassed = false;
    }
    return { passed: allPassed, results };
  }

  // Reference scenarios: scripted inputs with expected outcomes, used to
  // validate the simulation. Each scenario returns a function that
  // generates inputs over a time span.
  const SCENARIOS = {
    // Straight-line acceleration: constant throttle, no steering.
    straightAcceleration(duration, steps) {
      const n = steps || 300;
      return Array.from({ length: n }, (_, i) => ({
        t: (duration * i) / n,
        input: { throttle: 0.8, steer: 0, brake: 0 },
      }));
    },

    // Braking from speed: accelerate, then brake.
    brakingFromSpeed(duration, steps) {
      const n = steps || 400;
      const half = Math.floor(n / 2);
      return Array.from({ length: n }, (_, i) => ({
        t: (duration * i) / n,
        input: i < half ? { throttle: 0.9, steer: 0, brake: 0 } : { throttle: 0, steer: 0, brake: 1 },
      }));
    },

    // Constant-radius turn: gentle steering with throttle.
    constantTurn(duration, steps) {
      const n = steps || 400;
      return Array.from({ length: n }, () => ({
        t: 0,
        input: { throttle: 0.5, steer: 0.15, brake: 0 },
      }));
    },

    // Slalom: oscillating steering.
    slalom(duration, steps) {
      const n = steps || 500;
      return Array.from({ length: n }, (_, i) => ({
        t: (duration * i) / n,
        input: { throttle: 0.6, steer: 0.3 * Math.sin(i * 0.05), brake: 0 },
      }));
    },
  };

  // Run a scenario against a simulation and record the telemetry stream.
  // Returns { stream, inputs }.
  function runScenario(sim, scenarioKey, params) {
    const scenario = SCENARIOS[scenarioKey];
    if (!scenario) throw new Error("Unknown scenario: " + scenarioKey);
    const steps = scenario(params && params.duration, params && params.steps);
    const stream = new TelemetryStream();
    for (const step of steps) {
      const input = step.input;
      sim.accumulator += sim.timestep;
      const { steps: ran } = { steps: 1 };
      void ran;
      // Advance exactly one fixed step per recorded sample.
      const res = DA.vehicleSim.step(sim, input);
      void res;
      stream.record(sim);
    }
    return { stream, inputs: steps };
  }

  return {
    FIELDS,
    sampleOf,
    TelemetryStream,
    INVARIANTS,
    runInvariants,
    SCENARIOS,
    runScenario,
  };
})();
