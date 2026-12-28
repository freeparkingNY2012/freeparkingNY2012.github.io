// Drive America — vehicle mass, center of gravity, and weight distribution
// (task 4.1.2.1). Axle loads, weight distribution from parameters, and
// load-transfer helpers under acceleration/braking. DOM-free physics.
DA.vehicleMass = (function () {
  "use strict";

  // Default center-of-gravity position relative to the rear axle:
  // height and longitudinal position as a fraction of the wheelbase.
  const COG_DEFAULT = {
    height: 0.55,       // fraction of vehicle height
    longitudinal: 0.45, // fraction of wheelbase from rear axle (front-heavy)
  };

  // Build the mass model from vehicle parameters.
  // params: { mass, wheelbase, height, ... }
  function createMassModel(params) {
    const p = params || {};
    const mass = p.mass === undefined ? 1500 : p.mass;
    const wheelbase = p.wheelbase === undefined ? 2.7 : p.wheelbase;
    const height = p.height === undefined ? 1.4 : p.height;
    const cog = {
      height: (p.cogHeight === undefined ? COG_DEFAULT.height : p.cogHeight) * height,
      longitudinal: (p.cogLongitudinal === undefined ? COG_DEFAULT.longitudinal : p.cogLongitudinal) * wheelbase,
    };
    return { mass, wheelbase, height, cog };
  }

  // Static axle loads: front and rear, in Newtons. Front load depends on
  // the CoG's longitudinal position: the closer to the front, the more
  // weight on the front axle.
  function axleLoads(model) {
    const { mass, wheelbase, cog } = model;
    const g = 9.81;
    const totalWeight = mass * g;
    const rearFraction = 1 - cog.longitudinal / wheelbase;
    const frontFraction = 1 - rearFraction;
    return {
      front: totalWeight * frontFraction,
      rear: totalWeight * rearFraction,
      total: totalWeight,
    };
  }

  // Load transfer under longitudinal acceleration/braking.
  // accel: m/s^2 (positive = accelerating forward).
  // Returns the front/rear load deltas in Newtons: front loses load under
  // acceleration, rear gains it.
  function loadTransfer(model, accel) {
    const { mass, height, cog, wheelbase } = model;
    const transfer = (mass * Math.abs(accel) * cog.height) / wheelbase;
    if (accel >= 0) {
      return { front: -transfer, rear: transfer };
    }
    return { front: transfer, rear: -transfer };
  }

  // Dynamic axle loads under acceleration: static loads plus transfer.
  function dynamicAxleLoads(model, accel) {
    const staticLoads = axleLoads(model);
    const transfer = loadTransfer(model, accel);
    return {
      front: staticLoads.front + transfer.front,
      rear: staticLoads.rear + transfer.rear,
      total: staticLoads.total,
    };
  }

  // Weight distribution percentages (front/rear).
  function weightDistribution(model) {
    const loads = axleLoads(model);
    return {
      front: loads.front / loads.total,
      rear: loads.rear / loads.total,
    };
  }

  // Load per tire: split each axle load across its two tires.
  function tireLoads(model, accel) {
    const loads = dynamicAxleLoads(model, accel);
    return {
      frontLeft: loads.front / 2,
      frontRight: loads.front / 2,
      rearLeft: loads.rear / 2,
      rearRight: loads.rear / 2,
    };
  }

  // Validate a mass model: no negative or NaN loads under normal inputs.
  function validateModel(model) {
    const errors = [];
    if (!Number.isFinite(model.mass) || model.mass <= 0) {
      errors.push("mass must be positive and finite");
    }
    if (!Number.isFinite(model.wheelbase) || model.wheelbase <= 0) {
      errors.push("wheelbase must be positive and finite");
    }
    if (!Number.isFinite(model.cog.height) || model.cog.height <= 0) {
      errors.push("cog height must be positive and finite");
    }
    // CoG must lie within the wheelbase span.
    if (model.cog.longitudinal < 0 || model.cog.longitudinal > model.wheelbase) {
      errors.push("cog longitudinal position must be within the wheelbase");
    }
    return errors;
  }

  return {
    COG_DEFAULT,
    createMassModel,
    axleLoads,
    loadTransfer,
    dynamicAxleLoads,
    weightDistribution,
    tireLoads,
    validateModel,
  };
})();
