// Drive America — heat transfer for engine, brakes, tires, fluids, cooling
// (task 4.1.11.1). Temperatures only; no mechanical failure simulation.
// DOM-free.
DA.vehicleThermal = (function () {
  "use strict";

  const DEFAULTS = {
    engine: {
      ambient: 20,      // °C
      heatCapacity: 1200,   // J/K
      coolantFlow: 0.004,   // cooling rate (1/s) when running
      idleHeat: 25,         // J/s generated at idle
      loadHeatFactor: 0.0008, // J/s per N·m of torque
    },
    brakes: {
      ambient: 20,
      heatCapacity: 400,
      cooling: 2.0,         // J/s lost at rest
      speedCooling: 0.05,   // extra cooling per m/s of speed
    },
    tires: {
      ambient: 20,
      heatCapacity: 300,
      rollingHeat: 2.0,     // J/s at speed
      slipHeat: 0.0002,     // J/s per slip ratio
      cooling: 1.0,
    },
  };

  // Create a thermal model from parameters.
  function createThermal(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    return {
      engine: Object.assign({}, p.engine, { temperature: p.engine.ambient }),
      brakes: Object.assign({}, p.brakes, { temperature: p.brakes.ambient }),
      tires: Object.assign({}, p.tires, { temperature: p.tires.ambient }),
    };
  }

  // Advance the engine temperature: heat from load and idle, cooled by
  // the coolant flow plus a thermostat that opens at high temperature,
  // and natural convection when stopped. The superlinear cooling keeps
  // the equilibrium bounded under any load.
  // rpm: current RPM; torque: engine torque (N·m); running: bool.
  function updateEngine(thermal, dt, rpm, torque, running) {
    const e = thermal.engine;
    const heat = running ? (e.idleHeat + Math.abs(torque) * e.loadHeatFactor) : 0;
    const delta = e.temperature - e.ambient;
    // Thermostat: above the open temperature, the coolant flow surges.
    const thermostat = e.thermostatTemp === undefined ? 90 : e.thermostatTemp;
    const boost = e.thermostatBoost === undefined ? 20 : e.thermostatBoost;
    let coolingRate = running ? e.coolantFlow : 0;
    if (running && delta > thermostat) {
      coolingRate += e.coolantFlow * boost * (delta - thermostat);
    }
    const cooling = (coolingRate + 0.001) * delta;
    e.temperature += (heat - cooling) * dt / e.heatCapacity;
    e.temperature = Math.max(e.ambient, e.temperature);
    return e.temperature;
  }

  // Advance brake temperatures from dissipated energy.
  // brakeForce: total force applied (N); speed: vehicle speed (m/s).
  function updateBrakes(thermal, dt, brakeForce, speed) {
    const b = thermal.brakes;
    // Heat from braking energy (F * v approximates power dissipated).
    const heat = Math.abs(brakeForce) * Math.abs(speed);
    const delta = b.temperature - b.ambient;
    // Cooling scales with the heat input and adds a superlinear term so
    // the equilibrium temperature stays bounded under any load.
    const baseCooling = b.cooling + b.speedCooling * Math.abs(speed);
    // Superlinear cooling (radiative at high temperature) keeps the
    // equilibrium bounded under any heat input.
    const cooling = baseCooling * delta + 0.001 * heat + 0.5 * delta * delta;
    b.temperature += (heat - cooling) * dt / b.heatCapacity;
    b.temperature = Math.max(b.ambient, b.temperature);
    return b.temperature;
  }

  // Advance tire temperatures from rolling and slip heat.
  // slip: combined slip ratio magnitude (0..1).
  function updateTires(thermal, dt, speed, slip) {
    const t = thermal.tires;
    const heat = t.rollingHeat * Math.abs(speed) + t.slipHeat * Math.abs(slip) * 100;
    const delta = t.temperature - t.ambient;
    const baseCooling = t.cooling + t.cooling * Math.abs(speed) * 0.1;
    const cooling = baseCooling * delta + 0.001 * heat + 0.0005 * delta * delta;
    t.temperature += (heat - cooling) * dt / t.heatCapacity;
    t.temperature = Math.max(t.ambient, t.temperature);
    return t.temperature;
  }

  // Update all thermal systems in one call.
  function updateAll(thermal, dt, state) {
    const s = state || {};
    updateEngine(thermal, dt, s.rpm || 0, s.torque || 0, s.running !== false);
    updateBrakes(thermal, dt, s.brakeForce || 0, s.speed || 0);
    updateTires(thermal, dt, s.speed || 0, s.slip || 0);
    return thermal;
  }

  // Check whether a system is overheating: temperature above its limit.
  // limits: { engine, brakes, tires } in °C (defaults are conservative).
  function isOverheating(thermal, limits) {
    const lim = limits || { engine: 120, brakes: 800, tires: 150 };
    return {
      engine: thermal.engine.temperature > lim.engine,
      brakes: thermal.brakes.temperature > lim.brakes,
      tires: thermal.tires.temperature > lim.tires,
    };
  }

  // Cooling response: how much faster the system cools at higher speeds
  // (ram air effect). Returns a multiplier on the cooling rate.
  function coolingMultiplier(speed) {
    return 1 + Math.min(2, Math.abs(speed) * 0.01);
  }

  // Temperature bounds check: no system may exceed a sane ceiling.
  function isBounded(thermal, ceiling) {
    const c = ceiling || { engine: 250, brakes: 1200, tires: 300 };
    return (
      thermal.engine.temperature <= c.engine &&
      thermal.brakes.temperature <= c.brakes &&
      thermal.tires.temperature <= c.tires
    );
  }

  return {
    DEFAULTS,
    createThermal,
    updateEngine,
    updateBrakes,
    updateTires,
    updateAll,
    isOverheating,
    coolingMultiplier,
    isBounded,
  };
})();
