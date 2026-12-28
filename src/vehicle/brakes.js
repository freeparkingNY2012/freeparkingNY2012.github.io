// Drive America — brake force, distribution, and ABS (task 4.1.8.1).
// Brake pressure/force, bias, lock detection, ABS modulation, and brake
// temperature. DOM-free physics.
DA.vehicleBrakes = (function () {
  "use strict";

  const DEFAULTS = {
    brakePower: 900,       // maximum brake force per wheel at full pressure (N)
    bias: 0.6,             // front bias (0..1, 0.5 = even)
    ABSEnabled: true,
    lockThreshold: 0.15,   // slip ratio above which a wheel is considered locked
    ABSModulationRate: 20, // Hz: how fast ABS cycles the brake pressure
    temperatureCapacity: 800, // heat capacity before fade begins
    coolingRate: 1.5,       // heat lost per second at rest
    fadeStartTemp: 500,    // temperature where fade begins
  };

  // Create a brake system model for a vehicle.
  function createBrakes(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      brakePower: p.brakePower,
      bias: p.bias,
      ABSEnabled: p.ABSEnabled,
      lockThreshold: p.lockThreshold,
      ABSModulationRate: p.ABSModulationRate,
      temperatureCapacity: p.temperatureCapacity,
      coolingRate: p.coolingRate,
      fadeStartTemp: p.fadeStartTemp,
      // Per-wheel state.
      frontLeft: { pressure: 0, force: 0, temperature: 0, locked: false },
      frontRight: { pressure: 0, force: 0, temperature: 0, locked: false },
      rearLeft: { pressure: 0, force: 0, temperature: 0, locked: false },
      rearRight: { pressure: 0, force: 0, temperature: 0, locked: false },
      _absPhase: 0,
    };
  }

  // Brake force from pressure: force = pressure * brakePower, capped.
  function brakeForce(pressure, brakes) {
    const p = Math.max(0, Math.min(1, pressure));
    return p * brakes.brakePower;
  }

  // Distribute total brake force to the four wheels with the front bias.
  // bias: fraction of total force on the front axle (0..1).
  function distribute(brakes, totalForce) {
    const frontTotal = totalForce * brakes.bias;
    const rearTotal = totalForce * (1 - brakes.bias);
    return {
      frontLeft: frontTotal / 2,
      frontRight: frontTotal / 2,
      rearLeft: rearTotal / 2,
      rearRight: rearTotal / 2,
    };
  }

  // Set brake pressure from a total pressure input and the bias.
  function applyPressure(brakes, pressure) {
    const dist = distribute(brakes, brakeForce(pressure, brakes));
    brakes.frontLeft.pressure = dist.frontLeft / brakes.brakePower;
    brakes.frontRight.pressure = dist.frontRight / brakes.brakePower;
    brakes.rearLeft.pressure = dist.rearLeft / brakes.brakePower;
    brakes.rearRight.pressure = dist.rearRight / brakes.brakePower;
    brakes.frontLeft.force = dist.frontLeft;
    brakes.frontRight.force = dist.frontRight;
    brakes.rearLeft.force = dist.rearLeft;
    brakes.rearRight.force = dist.rearRight;
    return brakes;
  }

  // Detect a locked wheel: slip ratio beyond the threshold.
  function detectLock(brakes, wheelName, slipRatio) {
    const wheel = brakes[wheelName];
    wheel.locked = Math.abs(slipRatio) > brakes.lockThreshold;
    return wheel.locked;
  }

  // ABS modulation: cycle the brake pressure of a locked wheel on and off
  // at the modulation rate. Returns the adjusted pressure (0..1).
  // phase: accumulated time in the ABS cycle (seconds).
  function absModulate(brakes, wheelName, phase) {
    const wheel = brakes[wheelName];
    if (!wheel.locked) return wheel.pressure;
    if (!brakes.ABSEnabled) return wheel.pressure;
    // Square-wave modulation: full pressure for half the cycle, zero for
    // the other half.
    const cycle = 1 / brakes.ABSModulationRate;
    const on = (phase % cycle) < cycle / 2;
    return on ? wheel.pressure : 0;
  }

  // Advance the ABS phase clock.
  function advanceAbs(brakes, dt) {
    brakes._absPhase += dt;
    return brakes;
  }

  // Apply ABS modulation to all wheels and recompute forces.
  function applyABS(brakes, slipRatios, dt) {
    advanceAbs(brakes, dt);
    const wheels = ["frontLeft", "frontRight", "rearLeft", "rearRight"];
    for (const name of wheels) {
      detectLock(brakes, name, slipRatios[name]);
      const modulated = absModulate(brakes, name, brakes._absPhase);
      const wheel = brakes[name];
      wheel.pressure = modulated;
      wheel.force = brakeForce(modulated, brakes);
    }
    return brakes;
  }

  // Brake temperature update: friction heat from brake force applied over
  // time, minus cooling. Fade reduces effective force above the threshold.
  function updateTemperature(brakes, dt) {
    for (const name of ["frontLeft", "frontRight", "rearLeft", "rearRight"]) {
      const wheel = brakes[name];
      // Heat gained proportional to force squared (energy dissipation).
      const heat = wheel.force * wheel.force * 0.0001 * dt;
      wheel.temperature += heat - brakes.coolingRate * dt;
      wheel.temperature = Math.max(0, Math.min(brakes.temperatureCapacity, wheel.temperature));
    }
    return brakes;
  }

  // Fade factor: effective force multiplier from brake temperature.
  // Below the fade threshold: 1.0. Above: linearly reduced.
  function fadeFactor(temperature, brakes) {
    if (temperature <= brakes.fadeStartTemp) return 1.0;
    const excess = temperature - brakes.fadeStartTemp;
    const maxExcess = brakes.temperatureCapacity - brakes.fadeStartTemp;
    const fade = Math.min(1, excess / maxExcess);
    return 1 - 0.5 * fade;
  }

  // Total braking force available after fade.
  function effectiveTotalForce(brakes) {
    const wheels = ["frontLeft", "frontRight", "rearLeft", "rearRight"];
    let total = 0;
    for (const name of wheels) {
      const w = brakes[name];
      total += w.force * fadeFactor(w.temperature, brakes);
    }
    return total;
  }

  return {
    DEFAULTS,
    createBrakes,
    brakeForce,
    distribute,
    applyPressure,
    detectLock,
    absModulate,
    advanceAbs,
    applyABS,
    updateTemperature,
    fadeFactor,
    effectiveTotalForce,
  };
})();
