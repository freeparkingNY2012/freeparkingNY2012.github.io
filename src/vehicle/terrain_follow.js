// Drive America — terrain contact and surface response (tasks 4.2.2.1, 6.9.x).
// Bridges the flat-plane vehicle integrator to the real heightfield: the car
// rides the ground (cut-and-fill roadbed included), pitches and rolls with the
// local slope, and loses grip/acceleration off the pavement. Pure given a world
// probe, so it is unit-testable and safe to run in the headless harness.
DA.vehicleTerrainFollow = (function () {
  "use strict";

  const DEFAULTS = {
    wheelbase: 2.7,
    track: 1.6,
    suspensionRate: 12,     // how fast the body settles onto the ground (Hz)
    maxClimbAngle: 0.62,    // radians (~35 deg) before the car grinds to a halt
    offroadDrag: 0.55,      // extra rolling resistance multiplier off asphalt
    shoulderDrag: 0.18,
    waterDrag: 1.6,
    grip: {
      asphalt: 1.0,
      shoulder: 0.86,
      grass: 0.72,
      dirt: 0.66,
      water: 0.42,
    },
    wetFactor: 0.82,        // multiplied on any surface when it is wet
    iceFactor: 0.5,
  };

  function create(params) {
    return Object.assign({}, DEFAULTS, params || {});
  }

  // Ground probe: prefers the roadbed-aware height when available.
  function groundHeight(world, x, z) {
    if (world && world.roadbed && world.roadbed.ready) return world.roadbed.heightAt(x, z);
    if (world && world.terrain) return world.terrain.heightAt(x, z);
    return 0;
  }

  function surfaceType(world, x, z) {
    if (world && world.roadbed && world.roadbed.ready) return world.roadbed.surfaceAt(x, z);
    return "asphalt";
  }

  // Slope basis at a point from three ground samples. Returns the surface
  // normal plus the longitudinal / lateral grades along the car's axes.
  function slopeAt(world, x, z, heading, opts) {
    const o = opts || DEFAULTS;
    const d = 2.5;
    const hL = groundHeight(world, x - d, z);
    const hR = groundHeight(world, x + d, z);
    const hD = groundHeight(world, x, z - d);
    const hU = groundHeight(world, x, z + d);
    const normal = DA.math.V3.normalize([hL - hR, 2 * d, hD - hU]);
    // Forward is (-sin h, 0, -cos h); right is (cos h, 0, -sin h).
    const fwd = [-Math.sin(heading), 0, -Math.cos(heading)];
    const right = [Math.cos(heading), 0, -Math.sin(heading)];
    const gradX = (hR - hL) / (2 * d);
    const gradZ = (hU - hD) / (2 * d);
    const longitudinalGrade = gradX * fwd[0] + gradZ * fwd[2];
    const lateralGrade = gradX * right[0] + gradZ * right[2];
    return {
      normal,
      longitudinalGrade,
      lateralGrade,
      pitch: Math.asin(DA.math.util.clamp(-longitudinalGrade, -1, 1)),
      roll: Math.asin(DA.math.util.clamp(lateralGrade, -1, 1)),
      slopeAngle: Math.acos(DA.math.util.clamp(normal[1], -1, 1)),
    };
  }

  // Friction multiplier for the current surface and weather.
  function gripMultiplier(contact, wetness, opts) {
    const o = opts || DEFAULTS;
    const base = o.grip[contact.surface] !== undefined ? o.grip[contact.surface] : 1;
    const w = DA.math.util.clamp(wetness || 0, 0, 1);
    return base * (1 - (1 - o.wetFactor) * w);
  }

  // Sample everything the renderer and physics need at this instant.
  function probe(world, state, opts) {
    const o = opts || DEFAULTS;
    const x = state.position[0], z = state.position[2];
    const surface = surfaceType(world, x, z);
    const slope = slopeAt(world, x, z, state.heading, o);
    const ground = groundHeight(world, x, z);
    return {
      x, z, ground, surface,
      pitch: slope.pitch,
      roll: slope.roll,
      normal: slope.normal,
      longitudinalGrade: slope.longitudinalGrade,
      lateralGrade: slope.lateralGrade,
      slopeAngle: slope.slopeAngle,
      clearance: (state.position[1] || 0) - ground,
    };
  }

  // Advance the contact state: ride the ground with a spring, resist the slope,
  // and bleed speed on soft surfaces. Mutates sim.state (position, pitch/roll,
  // speed) and returns the contact record for the renderer / telemetry.
  function apply(sim, world, opts, wetness, dt) {
    const o = opts || DEFAULTS;
    const s = sim.state;
    const step = dt || sim.timestep || 1 / 120;
    const contact = probe(world, s, o);
    const grip = gripMultiplier(contact, wetness, o);

    // --- spring ride onto the ground -------------------------------------
    const targetY = contact.ground;
    const k = Math.min(1, 2 * Math.PI * o.suspensionRate * step);
    s.position[1] = (s.position[1] === undefined ? targetY : s.position[1]) + (targetY - s.position[1]) * k;
    s.groundY = contact.ground;
    s.surface = contact.surface;
    s.gripFactor = grip;

    // --- attitude with smoothing so the body does not snap ----------------
    const att = Math.min(1, k * 0.6);
    s.pitch = (s.pitch || 0) + (contact.pitch - (s.pitch || 0)) * att;
    s.roll = (s.roll || 0) + (contact.roll - (s.roll || 0)) * att;

    // --- longitudinal response to grade and surface ----------------------
    const G = 9.81;
    let accel = 0;
    // Gravity component along the slope (positive grade = uphill ahead).
    accel -= G * contact.longitudinalGrade;
    // Soft surfaces scrub speed.
    if (contact.surface === "grass" || contact.surface === "dirt") {
      accel -= o.offroadDrag * (1 - grip) * 9.81 * Math.sign(s.speed || 0) * Math.min(1, Math.abs(s.speed) / 8 + 0.25);
    } else if (contact.surface === "shoulder") {
      accel -= o.shoulderDrag * Math.sign(s.speed || 0) * Math.min(1, Math.abs(s.speed) / 12 + 0.15);
    } else if (contact.surface === "water") {
      accel -= o.waterDrag * Math.sign(s.speed || 0) * (0.4 + Math.abs(s.speed) / 10);
    }
    // Steep-slope limiting: the flat-plane integrator has no traction circle.
    if (Math.abs(contact.slopeAngle) > o.maxClimbAngle) {
      accel -= (Math.abs(contact.slopeAngle) - o.maxClimbAngle) * 26 * Math.sign(s.speed || 1);
    }
    let next = s.speed + accel * step;
    if (s.speed > 0 && next < 0) next = 0; // no reverse from slope alone
    s.speed = Math.max(0, next);

    // Grip-aware lateral limit: low grip understeers (yaw authority drops).
    s.yawGrip = grip;
    return contact;
  }

  return { DEFAULTS, create, groundHeight, surfaceType, slopeAt, gripMultiplier, probe, apply };
})();
