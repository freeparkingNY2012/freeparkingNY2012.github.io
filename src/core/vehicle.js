/*
 * core/vehicle.js — planar bicycle-model vehicle dynamics with vertical
 * suspension and an automatic (or manual) transmission. Fixed-timestep,
 * deterministic given (state, controls, dt, world). No DOM.
 *
 * Implemented requirement groups: PHY-CHS, PHY-SUS, PHY-STE, PHY-TIR,
 * PHY-ENG, PHY-DRV, PHY-BRK, PHY-AER, PHY-RDS (surface grip), PHY-HND,
 * PHY-NUM (fixed step / invariants). ABS / traction / stability are
 * implemented as toggleable assists (SPEC 10 / 15).
 *
 * Coordinate convention: heading h from +X toward +Z. Local forward speed u,
 * rightward lateral speed v, yaw rate r. World velocity derived from (u,v,h).
 */
(function (global) {
  'use strict';
  const DA = (global.DA = global.DA || {});
  const { clamp, wrapAngle } = DA.math;

  const RHO = 1.225;        // air density
  const G = 9.81;
  const FIXED = 1 / 240;    // internal substep for stability

  function createVehicleState(spec, world, spawn) {
    const sp = spawn || (world && world.spawn) || { x: 0, y: 0, z: 0, heading: 0 };
    const Iz = spec.mass * Math.pow(spec.a + spec.b, 2) / 12 * 1.5;
    return {
      spec,
      x: sp.x, y: sp.y + 0.55, z: sp.z,
      heading: sp.heading || 0,
      u: 0, v: 0, r: 0,
      pitch: 0, roll: 0,
      wheelSpin: 0,
      gear: 0,
      rpm: 900,
      throttle: 0, brake: 0, steer: 0, handbrake: false,
      onRoad: true,
      surfaceGrip: 1.0,
      brakeTempC: 80,
      engineTempC: 90,
      speedMph: 0,
      _suspV: 0,
      Iz,
    };
  }

  function torqueCurve(spec, rpm) {
    const t = clamp(rpm / spec.redlineRpm, 0, 1);
    const peakPos = clamp(spec.torqueRpm / spec.redlineRpm, 0.2, 0.9);
    const g = Math.exp(-Math.pow(t - peakPos, 2) / (2 * 0.18 * 0.18));
    return spec.peakTorqueNm * (0.7 + 0.3 * g);
  }

  function wheelOmegaToRpm(spec, wheelOmega, gear) {
    const ratio = spec.gearRatios[gear] * spec.finalDrive;
    return Math.abs(wheelOmega) * ratio * 60 / (2 * Math.PI);
  }

  function autoGear(state, spec, wheelOmega) {
    const red = spec.redlineRpm;
    const rpmOf = (g) => wheelOmegaToRpm(spec, wheelOmega, g);
    let g = state.gear;
    let rpm = rpmOf(g);
    // upshift
    while (rpm > red * 0.95 && g < spec.gearRatios.length - 1) { g++; rpm = rpmOf(g); }
    // downshift
    while (rpm < 1500 && g > 0) { g--; rpm = rpmOf(g); }
    // hard over-rev guard
    while (rpmOf(g) > red * 0.995 && g > 0) g--;
    return g;
  }

  function surfaceAt(world, x, z) {
    if (!world) return { onRoad: true, grip: 1.0 };
    const near = DA.world.nearestPoint(world, x, z);
    const onRoad = near.dist <= world.halfWidth * 1.05;
    let grip = onRoad ? 1.0 : 0.62;
    // cross streets also count as road
    if (!onRoad && world.crossRoads) {
      for (const cr of world.crossRoads) {
        const dx = x - cr.cx, dz = z - cr.cz;
        // local along cross axis
        const along = dx * cr.tx + dz * cr.tz;
        const across = dx * cr.nx + dz * cr.nz;
        if (Math.abs(along) <= cr.halfLen && Math.abs(across) <= cr.halfWidth * 1.05) {
          grip = 1.0; break;
        }
      }
    }
    return { onRoad, grip };
  }

  /*
   * Advance the vehicle by dt seconds. `controls` is optional; missing fields
   * default to zero. opts.assists may toggle abs / traction / stability.
   */
  function stepVehicle(state, controls, dt, world, opts) {
    controls = controls || {};
    opts = opts || {};
    const assists = opts.assists || { abs: true, traction: true, stability: true };
    const manual = !!opts.manual;

    // clamp dt, substep for numerical stability (deterministic)
    dt = clamp(dt, 0, 0.1);
    let remaining = dt;
    while (remaining > 1e-6) {
      const h = Math.min(FIXED, remaining);
      substep(state, controls, h, world, assists, manual, opts);
      remaining -= h;
    }

    // derived readouts
    const speed = Math.hypot(state.u, state.v);
    state.speedMph = speed * 2.23694;
    return state;
  }

  function substep(state, c, h, world, assists, manual, opts) {
    opts = opts || {};
    const spec = state.spec;
    const throttle = clamp(c.throttle || 0, 0, 1);
    const brake = clamp(c.brake || 0, 0, 1);
    let steer = clamp(c.steer || 0, -1, 1);
    const handbrake = !!c.handbrake;

    state.throttle = throttle; state.brake = brake; state.steer = steer;

    const R = spec.wheelRadius;
    let wheelOmega = state.u / R;
    const L = spec.a + spec.b;

    // ---- Transmission ----
    let gear = state.gear;
    if (manual) {
      if (c.shiftUp) gear = Math.min(spec.gearRatios.length - 1, gear + 1);
      if (c.shiftDown) gear = Math.max(0, gear - 1);
    } else {
      gear = autoGear(state, spec, wheelOmega);
    }
    state.gear = gear;
    const ratio = spec.gearRatios[gear] * spec.finalDrive;

    // ---- Engine torque ----
    let rpm = wheelOmegaToRpm(spec, wheelOmega, gear);
    rpm = clamp(rpm, 800, spec.redlineRpm * 1.05);
    let engineTorque = 0;
    if (!manual || c.clutch !== false) {
      const revLimited = rpm >= spec.redlineRpm;
      const eff = 0.92;
      engineTorque = throttle * torqueCurve(spec, rpm) * (revLimited ? 0 : 1) * eff;
    }
    // drive force at the wheels (single effective contact for longitudinal)
    let driveForce = (engineTorque * ratio) / R;

    // reverse gear: brake input at near-stop engages reverse
    const reversing = brake > 0.05 && state.u < 0.6 && throttle < 0.05;
    if (reversing) {
      const revRatio = spec.gearRatios[0] * spec.finalDrive;
      driveForce = -brake * spec.peakTorqueNm * revRatio / R * 0.4;
    }
    state.reversing = reversing;

    // ---- Traction control (limit wheelspin) ----
    if (assists.traction) {
      const maxTrac = spec.peakTorqueNm * ratio / R * 1.05;
      if (driveForce > maxTrac) driveForce = maxTrac;
      if (driveForce < -maxTrac) driveForce = -maxTrac;
    }

    // ---- Longitudinal forces ----
    const u = state.u;
    const speed = Math.hypot(u, state.v);
    let Fdrag = 0.5 * RHO * spec.CdA * u * Math.abs(u);
    const Crr = 0.015;
    let Froll = Crr * spec.mass * G * (u >= 0 ? 1 : -1) * (speed > 0.1 ? 1 : 0);
    let Feng = 0;
    if (throttle < 0.02) {
      // engine braking scales with rpm
      Feng = (u >= 0 ? 1 : -1) * Math.min(Math.abs(u) * 0.04, 0.03 * spec.mass * G);
    }
    let Fbrake = reversing ? 0 : brake * spec.brakeForce;
    if (assists.abs && speed > 1) {
      const maxBrake = spec.brakeForce * 0.85; // leave headroom so wheels don't lock
      if (Fbrake > maxBrake) Fbrake = maxBrake;
    }

    let Fx = driveForce - Fdrag - Froll - Feng - Fbrake * Math.sign(u || 1);
    if (Math.abs(u) < 0.2 && Fx < 0) Fx = Math.max(Fx, -spec.mass * G * 0.05); // avoid creeping backward oddly at rest

    const ax = Fx / spec.mass;
    state.u += ax * h;

    // ---- Lateral bicycle model ----
    const surf = surfaceAt(world, state.x, state.z);
    state.onRoad = surf.onRoad;
    state.surfaceGrip = surf.grip;
    const gripMul = surf.grip * (opts.gripScale || 1); // weather scales grip (rain < 1)

    let delta = steer * 0.55;                       // base max steer ~31.5 deg
    delta *= clamp(1 - 0.45 * (Math.abs(state.u) / 40), 0.35, 1); // speed-sensitive
    if (handbrake) delta *= 1.0;

    const maxLat = spec.mass * G * gripMul;          // approximate total lateral budget
    let Fyf = 0, Fyr = 0, alphaF = 0, alphaR = 0;
    if (Math.abs(state.u) > 0.5) {
      const denom = Math.abs(state.u) + 0.5;
      alphaF = Math.atan2(state.v + spec.a * state.r, denom) - delta;
      alphaR = Math.atan2(state.v - spec.b * state.r, denom);
      // linear tires saturated by available grip (load-dependent caps)
      const Fz_f = (spec.mass * G * spec.b / L);
      const Fz_r = (spec.mass * G * spec.a / L);
      // Cornering stiffness: catalog values are in kN/rad-ish units; scale to N/rad.
      let cf = spec.Cfront * 9000 * gripMul;
      let cr = spec.Crear * 9000 * gripMul;
      Fyf = -clamp(cf * alphaF, -Fz_f * 1.4, Fz_f * 1.4);
      Fyr = -clamp(cr * alphaR, -Fz_r * 1.4, Fz_r * 1.4);
    }

    // stability control trims yaw if it diverges from steering intent
    if (assists.stability && Math.abs(state.u) > 2) {
      const yawErr = state.r - (delta * Math.abs(state.u) * 0.25);
      if (Math.abs(yawErr) > 0.6) {
        Fyf *= 0.85; Fyr *= 0.85;
      }
    }

    const Iz = state.Iz;
    const dr = (spec.a * Fyf - spec.b * Fyr) / Iz;
    state.r += dr * h;
    state.r = clamp(state.r, -6, 6);

    const dv = (Fyf + Fyr) / spec.mass - state.r * state.u;
    state.v += dv * h;

    // handbrake locks rear laterally
    if (handbrake) { state.v *= (1 - 2.0 * h); }

    // clamp wild states
    state.v = clamp(state.v, -40, 40);
    state.u = clamp(state.u, -25, 120);

    // integrate pose
    state.heading = wrapAngle(state.heading + state.r * h);
    const hdg = state.heading;
    const vx = state.u * Math.cos(hdg) + state.v * Math.sin(hdg);
    const vz = state.u * Math.sin(hdg) - state.v * Math.cos(hdg);
    state.x += vx * h;
    state.z += vz * h;

    // ---- Vertical suspension (spring to road surface or terrain) ----
    if (world) {
      let targetY;
      if (surf.onRoad) {
        const near = DA.world.nearestPoint(world, state.x, state.z);
        targetY = near.point.y + 0.55;
      } else if (world.sampleTerrain) {
        targetY = world.sampleTerrain(state.x, state.z) + 0.55;
      }
      if (targetY !== undefined) {
        const k = 120, c = 18;
        const f = (targetY - state.y) * k - state._suspV * c;
        state._suspV = state._suspV + f * h;
        state.y += state._suspV * h;
      }
    }
    // visual pitch/roll from accelerations
    const latAcc = (Fyf + Fyr) / spec.mass;
    state.pitch = clamp(-ax / G * 0.12, -0.18, 0.18);
    state.roll = clamp(latAcc / G * 0.10, -0.18, 0.18);

    // ---- Readouts ----
    state.wheelSpin += wheelOmega * h;
    state.rpm = clamp(rpm, 800, spec.redlineRpm * 1.02);
    if (manual) state.gear = gear;

    // ---- Thermal (simple, PHY-THM stub) ----
    state.brakeTempC += (brake * 220 - (state.brakeTempC - 80) * 0.4) * h;
    state.engineTempC += (throttle * 40 - (state.engineTempC - 90) * 0.15) * h;
  }

  const api = { createVehicleState, stepVehicle, torqueCurve, autoGear, surfaceAt, FIXED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.vehicle = api;
})(typeof window !== 'undefined' ? window : globalThis);
