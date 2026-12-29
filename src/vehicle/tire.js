// DRIVE AMERICA — vehicle/tire.js
// Tire model (SPEC §6.4): slip angle/ratio, grip curves, load sensitivity, combined
// slip (friction circle), peak grip + progressive loss, temperature warm-up/overheat,
// and wear. Deterministic and fixed-step integrable (issue #280).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.tire = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Default tire parameters. Values are engineering-style estimates (flagged estimated).
  const DEFAULTS = {
    refLoad: 4000,          // N reference vertical load for grip calibration
    muBase: 1.15,           // peak grip coefficient at optimal temperature (dry)
    loadSensitivity: 0.42,  // mu scales as (load/refLoad)^loadSensitivity
    slipRatioPeak: 0.16,    // longitudinal slip at peak grip
    slipAnglePeak: 0.21,    // rad lateral slip at peak grip
    slipRatioSaturate: 0.9, // progressive loss begins beyond this slip ratio
    slipAngleSaturate: 1.1, // progressive loss beyond this slip angle (rad)
    warmTime: 6.0,          // seconds to reach optimal temperature (simplified)
    overheatTemp: 1.6,      // temperature factor above which grip degrades
    coolRate: 0.15,         // per-second cooling rate when not under load
    wearRate: 0.02,         // wear accumulation scale
  };

  function createTire(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const state = {
      slipAngle: 0,    // rad: angle between velocity vector and wheel heading
      slipRatio: 0,    // 0..1: longitudinal slip (driven wheel)
      temperature: 0,  // 0..~2: warm-up factor (0 cold, 1 optimal)
      wear: 0,         // 0..1 degradation
      normalLoad: 0,   // N vertical load (set by suspension)
      Fx: 0,           // longitudinal force (N)
      Fy: 0,           // lateral force (N)
    };

    // Peak grip coefficient accounting for load sensitivity, temperature, and wear.
    function muMax() {
      const loadFactor = Math.pow(Math.max(state.normalLoad, 1) / p.refLoad, p.loadSensitivity);
      const tempFactor = tempGripFactor();
      const wearFactor = 1 - 0.5 * state.wear; // up to 50% grip loss at full wear
      return p.muBase * loadFactor * tempFactor * wearFactor;
    }

    function tempGripFactor() {
      // Warm-up ramp to 1, then overheating degrades grip.
      if (state.temperature < 1) return 0.7 + 0.3 * state.temperature; // cold has less grip
      const over = state.temperature - 1;
      return Math.max(0.4, 1 - 0.6 * over);
    }

    // Grip curve: parabolic rise to peak, then progressive loss (SPEC §6.4 peak grip,
    // progressive grip loss, saturation and recovery).
    function gripCurve(s, peak, sat) {
      const r = s / peak;
      if (r <= 1) return 2 * r - r * r;          // rising to peak (value 1 at peak)
      const excess = (s - peak) / (sat - peak);  // 0..1+ beyond peak
      return Math.max(0, 1 - 0.35 * Math.min(excess, 1.5)); // progressive loss (lockup keeps ~60% of peak)
    }

    // Update the tire with current conditions. Returns {Fx, Fy}.
    function update(dt, input) {
      state.slipAngle = input.slipAngle || 0;
      state.slipRatio = clamp(input.slipRatio || 0, -1, 1);
      state.normalLoad = input.normalLoad || 0;

      const mu = muMax();
      const Fz = state.normalLoad;

      // Longitudinal and lateral force from grip curves, capped by friction circle.
      let Fx = mu * Fz * gripCurve(Math.abs(state.slipRatio), p.slipRatioPeak, p.slipRatioSaturate);
      Fx *= Math.sign(state.slipRatio || 1);
      let Fy = mu * Fz * gripCurve(Math.abs(state.slipAngle), p.slipAnglePeak, p.slipAngleSaturate);
      Fy *= Math.sign(state.slipAngle || 1);

      // Combined-slip: friction circle constraint (SPEC §6.4 combined-slip behavior).
      const mag = Math.hypot(Fx, Fy);
      const limit = mu * Fz;
      if (mag > limit) {
        const s = limit / mag;
        Fx *= s; Fy *= s;
      }

      state.Fx = Fx;
      state.Fy = Fy;

      // Temperature: warms under slip load, cools otherwise.
      const slipLoad = Math.abs(state.slipRatio) + Math.abs(state.slipAngle);
      const heat = slipLoad * 0.8 * dt;
      state.temperature += heat - p.coolRate * dt * (1 - Math.min(state.temperature, 1));
      state.temperature = clamp(state.temperature, 0, p.overheatTemp * 1.5);

      // Wear: accumulates with slip load.
      state.wear += p.wearRate * slipLoad * dt;
      state.wear = clamp(state.wear, 0, 1);

      return { Fx: Fx, Fy: Fy };
    }

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

    function reset() {
      state.slipAngle = 0; state.slipRatio = 0; state.temperature = 0;
      state.wear = 0; state.normalLoad = 0; state.Fx = 0; state.Fy = 0;
    }

    return { state: state, update: update, reset: reset, params: p };
  }

  return { createTire: createTire, DEFAULTS: DEFAULTS };
});
