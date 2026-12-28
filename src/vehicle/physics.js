// DRIVE AMERICA — vehicle/physics.js
// Fixed-timestep vehicle simulation: longitudinal, lateral, suspension. (DEC-003)
// Deterministic for given inputs. Real but simplified; detailed systems (full tire
// thermal, powertrain, etc.) are later-phase tasks (SPEC §6).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.physics = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DT = 1 / 120; // fixed simulation step (DEC-003)
  const GRAVITY = 9.81;

  // Create a vehicle sim instance from a spec object.
  function createVehicle(spec) {
    const state = {
      // position (world units, x/z horizontal, y up), heading (yaw), speed (m/s)
      x: 0, z: 0, y: 0,
      yaw: 0,
      speed: 0,            // scalar speed along heading
      vx: 0, vz: 0,        // velocity components (world)
      steer: 0,            // current steering angle (rad)
      throttle: 0,         // 0..1
      brake: 0,            // 0..1
      // suspension: compression per corner (m), 0 = full extension
      susp: [0, 0, 0, 0],
      suspVel: [0, 0, 0, 0],
      rideHeight: 0,
      // diagnostics
      lateralAccel: 0,
      longAccel: 0,
      slip: 0,
      onRoad: true,
      surfaceType: 'asphalt',
      speedLimit: null,
    };

    function reset(x, z, yaw) {
      state.x = x || 0; state.z = z || 0; state.y = 0; state.yaw = yaw || 0;
      state.speed = 0; state.vx = 0; state.vz = 0;
      state.steer = 0; state.throttle = 0; state.brake = 0;
      state.susp = [0, 0, 0, 0]; state.suspVel = [0, 0, 0, 0]; state.rideHeight = 0;
      state.lateralAccel = 0; state.longAccel = 0; state.slip = 0;
    }

    // One fixed step. inputs = {throttle, brake, steer, dt}
    function step(inputs) {
      const dt = inputs.dt || DT;
      const s = spec;
      const st = state;

      st.throttle = clamp(inputs.throttle || 0, 0, 1);
      st.brake = clamp(inputs.brake || 0, 0, 1);
      st.steer = clamp(inputs.steer || 0, -s.steerMax, s.steerMax) / s.steerRatio;

      // forward direction from yaw
      const fdx = Math.sin(st.yaw), fdz = Math.cos(st.yaw);

      // --- Longitudinal forces (along heading) ---
      // engine force scales with throttle and falls off with speed (simplified curve)
      const speed = Math.hypot(st.vx, st.vz);
      const speedFactor = Math.max(0, 1 - speed / (s.enginePower / (s.dragCoef * s.frontArea * 0.5) * 0.6));
      const engineForce = s.enginePower / Math.max(speed, 2.0) * st.throttle * speedFactor * 0.02;

      // rolling + aerodynamic drag (opposes motion)
      const drag = 0.5 * s.dragCoef * s.frontArea * speed * speed;
      const rollRes = s.mass * GRAVITY * 0.012 * (st.onRoad ? 1 : 1.8); // higher off-road

      // braking force
      const brakeForce = s.brakeForce * st.brake;

      let fLong = engineForce - drag - rollRes;
      if (st.brake > 0 && speed > 0.01) {
        fLong -= brakeForce * Math.sign(st.vx * fdx + st.vz * fdz > 0 ? 1 : -1);
      }
      st.longAccel = fLong / s.mass;

      // apply longitudinal acceleration along heading
      st.vx += fdx * st.longAccel * dt;
      st.vz += fdz * st.longAccel * dt;

      // --- Lateral / steering (bicycle-model-ish lateral force with grip limit) ---
      // lateral direction (left of heading)
      const ldx = Math.cos(st.yaw), ldz = -Math.sin(st.yaw);
      const lateralDesired = (st.speed / s.wheelbase) * Math.tan(st.steer) * s.wheelbase;
      // lateral velocity component
      let latVel = st.vx * ldx + st.vz * ldz;
      // desired lateral velocity from steering at current speed
      const latTarget = st.speed * Math.tan(st.steer) * 0.5;
      const grip = (s.tireGrip * GRAVITY) * (st.onRoad ? 1 : 0.6);
      let latForce = (latTarget - latVel) * s.mass * 6.0;
      // cap lateral force to grip limit (no unrealistic sliding)
      const latAccelLimit = grip;
      st.lateralAccel = latForce / s.mass;
      if (Math.abs(st.lateralAccel) > latAccelLimit) {
        st.lateralAccel = Math.sign(st.lateralAccel) * latAccelLimit;
        latForce = st.lateralAccel * s.mass;
      }
      st.vx += ldx * st.lateralAccel * dt;
      st.vz += ldz * st.lateralAccel * dt;

      st.slip = clamp(Math.abs(latVel) / Math.max(st.speed, 1), 0, 1);

      // --- Suspension (vertical) ---
      // Simple quarter-car: spring + damper against gravity; load transfer from accel.
      const loadTransfer = (st.longAccel * s.mass * s.cgHeight / s.wheelbase) * 0.5;
      const frontLoad = 0.5 + loadTransfer;
      const rearLoad = 0.5 - loadTransfer;
      for (let i = 0; i < 4; i++) {
        const cornerLoad = (i < 2 ? frontLoad : rearLoad);
        const gravityForce = s.mass * GRAVITY * cornerLoad * 0.25;
        const target = gravityForce / s.springRate;
        const k = s.springRate, c = s.damperRate;
        const f = -k * st.susp[i] - c * st.suspVel[i] + gravityForce;
        st.suspVel[i] += f / (s.mass * 0.25) * dt;
        st.susp[i] += st.suspVel[i] * dt;
        // bump stops
        if (st.susp[i] < 0) { st.susp[i] = 0; st.suspVel[i] = 0; }
        if (st.susp[i] > s.suspensionTravel) { st.susp[i] = s.suspensionTravel; st.suspVel[i] = 0; }
      }
      st.rideHeight = s.cgHeight - (st.susp[0] + st.susp[1] + st.susp[2] + st.susp[3]) * 0.25;

      // --- Integrate position & yaw ---
      st.x += st.vx * dt;
      st.z += st.vz * dt;
      // yaw rate from steering at speed
      const yawRate = (st.speed / s.wheelbase) * Math.tan(st.steer);
      st.yaw += yawRate * dt;

      st.speed = Math.hypot(st.vx, st.vz);
    }

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

    function setSurface(onRoad, surfaceType, speedLimit) {
      st.onRoad = onRoad; st.surfaceType = surfaceType; st.speedLimit = speedLimit;
    }

    return { state: state, step: step, reset: reset, setSurface: setSurface, DT: DT };
  }

  return { createVehicle: createVehicle, DT: DT };
});
