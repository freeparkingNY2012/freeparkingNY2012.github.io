// DRIVE AMERICA — vehicle/physics.js
// Fixed-timestep vehicle simulation driven by a per-corner tire model (SPEC §6).
// Longitudinal and lateral forces come from the tire model (slip ratio / slip angle,
// load sensitivity, friction circle). Suspension provides per-corner normal loads.
// Deterministic for given inputs (DEC-003).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.physics = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DT = 1 / 120; // fixed simulation step (DEC-003)
  const GRAVITY = 9.81;
  const WHEEL_RADIUS = 0.33; // m

  // Create a vehicle sim instance from a spec object.
  function createVehicle(spec) {
    const tires = [
      DA.tire.createTire(spec.tireParams), // FL
      DA.tire.createTire(spec.tireParams), // FR
      DA.tire.createTire(spec.tireParams), // RL
      DA.tire.createTire(spec.tireParams), // RR
    ];
    const transmission = DA.transmission.createTransmission(spec.transmissionParams);
    const collision = DA.collision.createCollision(spec.collisionParams);

    const state = {
      x: 0, z: 0, y: 0,
      yaw: 0,
      speed: 0,
      vx: 0, vz: 0,
      steer: 0,
      throttle: 0,
      brake: 0,
      wheelAngVelL: 0,   // left driven-wheel angular velocity
      wheelAngVelR: 0,   // right driven-wheel angular velocity
      wheelAngularVel: 0, // derived (average of driven wheels) for diagnostics
      gear: 1,
      rpm: 0,
      susp: [0, 0, 0, 0],
      suspVel: [0, 0, 0, 0],
      rideHeight: 0,
      // tire aggregate diagnostics (latest step)
      tireFx: 0, tireFy: 0,
      slipRatio: 0, slipAngle: 0,
      lateralAccel: 0, longAccel: 0,
      slip: 0,
      onRoad: true,
      surfaceType: 'asphalt',
      speedLimit: null,
    };

    function reset(x, z, yaw) {
      state.x = x || 0; state.z = z || 0; state.y = 0; state.yaw = yaw || 0;
      state.speed = 0; state.vx = 0; state.vz = 0;
      state.steer = 0; state.throttle = 0; state.brake = 0;
      state.wheelAngVelL = 0; state.wheelAngVelR = 0; state.wheelAngularVel = 0;
      state.gear = 1; state.rpm = 0;
      state.susp = [0, 0, 0, 0]; state.suspVel = [0, 0, 0, 0]; state.rideHeight = 0;
      state.tireFx = 0; state.tireFy = 0; state.slipRatio = 0; state.slipAngle = 0;
      state.lateralAccel = 0; state.longAccel = 0; state.slip = 0;
      tires.forEach(function (t) { t.reset(); });
      transmission.reset();
      collision.reset();
    }

    // Resolve current velocity into longitudinal (along heading) and lateral (left).
    function resolveVel() {
      const fdx = Math.sin(state.yaw), fdz = Math.cos(state.yaw);
      const ldx = Math.cos(state.yaw), ldz = -Math.sin(state.yaw);
      const vLong = state.vx * fdx + state.vz * fdz;
      const vLat = state.vx * ldx + state.vz * ldz;
      return { fdx: fdx, fdz: fdz, ldx: ldx, ldz: ldz, vLong: vLong, vLat: vLat };
    }

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

    // One fixed step. inputs = {throttle, brake, steer, dt}
    function step(inputs) {
      const dt = inputs.dt || DT;
      const s = spec;
      const st = state;

      st.throttle = clamp(inputs.throttle || 0, 0, 1);
      st.brake = clamp(inputs.brake || 0, 0, 1);
      st.steer = clamp(inputs.steer || 0, -s.steerMax, s.steerMax) / s.steerRatio;

      const vel = resolveVel();
      const vLong = vel.vLong, vLat = vel.vLat;
      const speed = Math.hypot(st.vx, st.vz);

      // --- Drivetrain: axle torque at the driven wheels (uses current wheel speeds) ---
      const engineTorque = s.engineTorque * st.throttle;
      const brakeTorque = s.brakeForce * st.brake * WHEEL_RADIUS;
      // Wheel rotational inertia (kg·m²). A realistic per-wheel value lets the
      // wheel spin up to the grip-limited slip quickly; using a fraction of the
      // vehicle mass per wheel would over-inert the wheel and starve traction.
      const wheelInertia = s.wheelInertia || 1.5;
      if (transmission.state.auto) transmission.autoShift(Math.max(st.wheelAngVelL, st.wheelAngVelR));
      state.gear = transmission.state.gear;
      state.rpm = transmission.state.rpm;
      const axle = transmission.apply({
        engineTorque: engineTorque,
        wheelAngularVels: [st.wheelAngVelL, st.wheelAngVelR],
        dt: dt,
      });

      // --- Suspension: per-corner normal loads (independent of wheel spin) ---
      const prevLongAccel = st.longAccel;
      const loadTransfer = (prevLongAccel * s.cgHeight / s.wheelbase) / GRAVITY; // dimensionless fraction
      const frontLoad = 0.5 + loadTransfer;
      const rearLoad = 0.5 - loadTransfer;
      const cornerLoads = [frontLoad, frontLoad, rearLoad, rearLoad]; // FL,FR,RL,RR
      for (let i = 0; i < 4; i++) {
        const gravityForce = s.mass * GRAVITY * cornerLoads[i] * 0.25;
        const k = s.springRate, c = s.damperRate;
        const f = -k * st.susp[i] - c * st.suspVel[i] + gravityForce;
        st.suspVel[i] += f / (s.mass * 0.25) * dt;
        st.susp[i] += st.suspVel[i] * dt;
        if (st.susp[i] < 0) { st.susp[i] = 0; st.suspVel[i] = 0; }
        if (st.susp[i] > s.suspensionTravel) { st.susp[i] = s.suspensionTravel; st.suspVel[i] = 0; }
        tires[i].state.normalLoad = Math.max(0, k * st.susp[i] + gravityForce * 0.5);
      }
      st.rideHeight = s.cgHeight - (st.susp[0] + st.susp[1] + st.susp[2] + st.susp[3]) * 0.25;

      // --- Slip ratio & angle from the CURRENT wheel speed & velocity ---
      // When starting from rest, allow slip to generate launch force (no zero guard).
      const wheelSpeed = st.wheelAngularVel * WHEEL_RADIUS;
      const denom = Math.max(Math.abs(vLong), 0.5);
      let slipRatio = (wheelSpeed - vLong) / denom;
      st.slipRatio = clamp(slipRatio, -1, 1);
      // Slip angle: lateral velocity vs wheel heading (front wheels steer).
      const baseSlipAngle = -Math.atan2(vLat, Math.max(Math.abs(vLong), 0.1));
      const frontSlip = baseSlipAngle + st.steer;
      const rearSlip = baseSlipAngle;
      st.slipAngle = frontSlip;

      // --- Tire forces (per corner) ---
      let totalFx = 0, totalFy = 0;
      const cornerFx = [0, 0, 0, 0];
      const slipAngles = [frontSlip, frontSlip, rearSlip, rearSlip];
      for (let i = 0; i < 4; i++) {
        const tireInput = {
          slipAngle: slipAngles[i],
          slipRatio: (i < 2 ? st.slipRatio : 0), // only driven (front) wheels have longitudinal slip here
          normalLoad: tires[i].state.normalLoad,
        };
        const f = tires[i].update(dt, tireInput);
        cornerFx[i] = f.Fx;
        totalFx += f.Fx;
        totalFy += f.Fy;
      }
      st.tireFx = totalFx; st.tireFy = totalFy;

      // --- Update wheel angular velocity WITH the tire reaction torque ---
      // The tire's longitudinal force acts at the contact patch, producing a
      // reaction torque (Fx * radius) on the driven wheel that opposes the
      // drive torque. Without this the wheels spin up unboundedly (wheelspin)
      // while the car creeps, because the tire force never feeds back to the
      // wheel. Subtracting it couples wheel spin to traction and limits slip.
      const reactionL = cornerFx[0] * WHEEL_RADIUS;
      const reactionR = cornerFx[1] * WHEEL_RADIUS;
      st.wheelAngVelL += (axle.left - brakeTorque - reactionL) / wheelInertia * dt;
      st.wheelAngVelR += (axle.right - brakeTorque - reactionR) / wheelInertia * dt;
      st.wheelAngVelL = Math.max(0, st.wheelAngVelL);
      st.wheelAngVelR = Math.max(0, st.wheelAngVelR);
      st.wheelAngularVel = (st.wheelAngVelL + st.wheelAngVelR) / 2;

      // --- Rolling + aerodynamic drag (opposes motion), applied along velocity ---
      const drag = 0.5 * s.dragCoef * s.frontArea * speed * speed;
      const rollRes = s.mass * GRAVITY * 0.012 * (st.onRoad ? 1 : 1.8);
      let dragFx = 0, dragFz = 0;
      if (speed > 0.001) {
        const ux = st.vx / speed, uz = st.vz / speed;
        dragFx = (drag + rollRes) * ux;
        dragFz = (drag + rollRes) * uz;
      }

      // --- Apply tire forces in world space, then extract accel components ---
      // Tire Fx is along the wheel heading (heading direction); Fy is left of heading.
      const Fx_world = totalFx * vel.fdx + totalFy * vel.ldx;
      const Fz_world = totalFx * vel.fdz + totalFy * vel.ldz;
      const ax = (Fx_world - dragFx) / s.mass;
      const az = (Fz_world - dragFz) / s.mass;
      st.vx += ax * dt;
      st.vz += az * dt;

      // diagnostics: longitudinal (along heading) and lateral (left of heading) accel
      st.longAccel = ax * vel.fdx + az * vel.fdz;
      st.lateralAccel = ax * vel.ldx + az * vel.ldz;

      st.slip = clamp(Math.abs(vLat) / Math.max(speed, 1), 0, 1);

      // --- Integrate position & yaw ---
      st.x += st.vx * dt;
      st.z += st.vz * dt;
      const yawRate = (speed / s.wheelbase) * Math.tan(st.steer);
      st.yaw += yawRate * dt;

      st.speed = Math.hypot(st.vx, st.vz);
    }

    function setSurface(onRoad, surfaceType, speedLimit) {
      state.onRoad = onRoad; state.surfaceType = surfaceType; state.speedLimit = speedLimit;
      // surface grip + damage affects tire base mu (off-road reduces grip, damage reduces grip)
      const damageGrip = collision.gripMultiplier();
      for (const t of tires) {
        t.params.muBase = (spec.tireGrip || 1.0) * (onRoad ? 1 : 0.6) * damageGrip;
      }
    }

    // Resolve collisions with nearby objects. objects: [{x,z,radius}].
    // Modifies vehicle position/velocity and accumulates damage.
    function resolveCollisions(objects) {
      return collision.resolve(state, objects);
    }

    return {
      state: state, tires: tires, transmission: transmission, collision: collision,
      resolveCollisions: resolveCollisions, step: step, reset: reset, setSurface: setSurface, DT: DT,
      get damage() { return collision.state.damage; },
      get lastImpact() { return collision.state.lastImpact; },
    };
  }

  return { createVehicle: createVehicle, DT: DT };
});
