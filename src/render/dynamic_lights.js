// Drive America — dynamic per-object lights and probes (task 3.6.2.1).
// Per-vehicle light sources, light probe approximations for ambient, and
// update budgets enforced per quality tier. DOM-free math + shader hooks.
DA.renderDynamicLights = (function () {
  "use strict";

  // Maximum number of dynamic lights per quality tier.
  const UPDATE_BUDGETS = {
    low: { maxLights: 4, probeGrid: 4 },
    medium: { maxLights: 8, probeGrid: 8 },
    high: { maxLights: 16, probeGrid: 8 },
    ultra: { maxLights: 32, probeGrid: 12 },
  };

  // Light parameters for a vehicle lamp: position, color, intensity,
  // range, and a toggle for the day/night activation.
  // state: { dayFactor (0..1), brake (bool), turn (none/left/right) }
  function vehicleLightSources(state) {
    const dayFactor = state.dayFactor !== undefined ? state.dayFactor : 1;
    const brakeOn = !!state.brake;
    const turn = state.turn || "none";
    const sources = [];

    const push = (name, pos, color, intensity, range) => {
      sources.push({ name, position: pos, color, intensity, range, active: intensity > 0 });
    };

    // Headlights (two spotlights) at night.
    const headOn = dayFactor < 0.5;
    push("headlight_left", [2.3, -0.4, -0.85], [1.0, 0.95, 0.85], headOn ? 0.9 : 0, 45);
    push("headlight_right", [2.3, -0.4, 0.85], [1.0, 0.95, 0.85], headOn ? 0.9 : 0, 45);

    // Taillights (point lights, always on).
    push("taillight_left", [-2.3, -0.3, -0.85], [0.8, 0.05, 0.05], 0.4, 8);
    push("taillight_right", [-2.3, -0.3, 0.85], [0.8, 0.05, 0.05], 0.4, 8);

    // Brake lights (brighter when braking).
    push("brake_left", [-2.3, -0.2, -0.85], [0.85, 0.05, 0.05], brakeOn ? 0.7 : 0.1, 10);
    push("brake_right", [-2.3, -0.2, 0.85], [0.85, 0.05, 0.05], brakeOn ? 0.7 : 0.1, 10);

    // Turn signals.
    const leftSignal = turn === "left";
    const rightSignal = turn === "right";
    push("turn_left", [2.3, 0.5, -0.9], [1.0, 0.5, 0.0], leftSignal ? 0.8 : 0, 8);
    push("turn_right", [2.3, 0.5, 0.9], [1.0, 0.5, 0.0], rightSignal ? 0.8 : 0, 8);

    return sources;
  }

  // Cull a light list to a budget: keep the highest-intensity lights.
  function applyBudget(lights, budget) {
    const max = budget.maxLights === undefined ? 16 : budget.maxLights;
    if (lights.length <= max) return lights.slice();
    const sorted = lights.slice().sort((a, b) => b.intensity - a.intensity);
    return sorted.slice(0, max);
  }

  // Light probe positions for a probe grid covering a region.
  // Returns [{ x, y, z }] at grid cell centers.
  function probeGrid(regionSize, grid) {
    const n = grid || 8;
    const out = [];
    const step = regionSize / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        out.push({
          x: -regionSize / 2 + step * (i + 0.5),
          y: 0,
          z: -regionSize / 2 + step * (j + 0.5),
        });
      }
    }
    return out;
  }

  // Approximate ambient from probe samples: the average of the sampled
  // irradiance values, with a deterministic bias from the seed.
  // probeIrradiance: array of [r, g, b] arrays.
  function ambientFromProbes(probeIrradiance, seed) {
    if (!probeIrradiance.length) return [0, 0, 0];
    let r = 0, g = 0, b = 0;
    for (const c of probeIrradiance) {
      r += c[0]; g += c[1]; b += c[2];
    }
    const n = probeIrradiance.length;
    // Small deterministic perturbation from the seed keeps the approximation
    // stable but varied per world.
    const jitter = ((seed >>> 0) % 1000) / 100000 - 0.005;
    return [r / n + jitter, g / n + jitter, b / n + jitter];
  }

  // Build the full dynamic light set for a vehicle within a budget.
  // state: vehicle simulation state; tier: quality tier key.
  function buildVehicleLights(state, tier) {
    const budget = UPDATE_BUDGETS[tier] || UPDATE_BUDGETS.high;
    const sources = vehicleLightSources(state);
    const active = sources.filter((s) => s.active);
    const budgeted = applyBudget(active, budget);
    return { sources, active: budgeted, budget, dropped: active.length - budgeted.length };
  }

  // Shader hooks for dynamic lights.
  const DYNAMIC_SHADER_HOOKS = `
    uniform vec4 uDynamicLightPos;
    uniform vec4 uDynamicLightColor;
    uniform float uDynamicLightIntensity;
    uniform float uDynamicLightRange;
    uniform vec3 uProbeAmbient;
  `;

  return {
    UPDATE_BUDGETS,
    vehicleLightSources,
    applyBudget,
    probeGrid,
    ambientFromProbes,
    buildVehicleLights,
    DYNAMIC_SHADER_HOOKS,
  };
})();
