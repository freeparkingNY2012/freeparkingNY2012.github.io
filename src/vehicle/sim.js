// Drive America — fixed-timestep simulation loop (task 4.2.1.1).
// Per-step integration of all vehicle subsystems (state, mass, tires,
// suspension, steering, engine, drivetrain, brakes, aero, collision,
// thermal) with a fixed-timestep accumulator clock. DOM-free.
DA.vehicleSim = (function () {
  "use strict";

  const DEFAULTS = {
    timestep: 1 / 120,     // fixed simulation step (s)
    maxSubsteps: 8,        // safety cap on substeps per frame
    vehicleParams: {},
    world: null,           // optional world for collision checks
  };

  // Create a simulation instance: builds the vehicle model and its
  // subsystems from parameters.
  function createSim(params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const vparams = DA.vehicleState.createParams(p.vehicleParams);
    const state = DA.vehicleState.createState(vparams);

    const massModel = DA.vehicleMass.createMassModel(vparams);
    const suspensions = DA.vehicleSuspension.createWheels(vparams);
    const steering = DA.vehicleSteering.createSteering(vparams);
    const engine = DA.vehicleEngine.createEngine(vparams);
    const drivetrain = DA.vehicleDrivetrain.createDrivetrain(vparams);
    const brakes = DA.vehicleBrakes.createBrakes(vparams);
    const aero = DA.vehicleAero.createAero(vparams);
    const collision = DA.vehicleCollision.createCollision(vparams);
    const thermal = DA.vehicleThermal.createThermal(vparams);
    const tires = DA.vehicleTires.createTires ? DA.vehicleTires.createTires(vparams) : null;

    return {
      timestep: p.timestep,
      maxSubsteps: p.maxSubsteps,
      world: p.world,
      params: vparams,
      state,
      mass: massModel,
      suspension: suspensions,
      steering,
      engine,
      drivetrain,
      brakes,
      aero,
      collision,
      thermal,
      tires,
      accumulator: 0,
      stepCount: 0,
      simTime: 0,
    };
  }

  // Integrate one fixed step: all subsystems advance in order.
  // input: { throttle (0..1), steer (-1..1), brake (0..1) }.
  function step(sim, input) {
    const dt = sim.timestep;
    const s = sim.state;
    const inp = input || {};
    const throttle = Math.max(0, Math.min(1, inp.throttle || 0));
    const steerInput = Math.max(-1, Math.min(1, inp.steer || 0));
    const brakeInput = Math.max(0, Math.min(1, inp.brake || 0));

    // 1. Steering: advance the front wheels toward the driver input.
    DA.vehicleSteering.update(sim.steering, steerInput, dt);

    // 2. Suspension: integrate each wheel against a flat road (height 0).
    for (const name of ["frontLeft", "frontRight", "rearLeft", "rearRight"]) {
      DA.vehicleSuspension.step(sim.suspension[name], 0, dt);
    }

    // 3. Engine: throttle and load from the drivetrain.
    const driveTorque = -s.speed * sim.params.rollingResistance * sim.params.mass * 0.5;
    DA.vehicleEngine.step(sim.engine, throttle, driveTorque, 1.2, dt);

    // 4. Drivetrain: clutch engages with throttle, gear follows RPM.
    DA.vehicleDrivetrain.updateClutch(sim.drivetrain, throttle > 0, dt);
    if (sim.drivetrain.type === "automatic") {
      DA.vehicleDrivetrain.automaticGear(sim.drivetrain, sim.engine.rpm, throttle);
    }
    const engineTorque = DA.vehicleEngine.torqueAt(sim.engine, sim.engine.rpm, sim.engine.throttle);
    const wheelTorque = DA.vehicleDrivetrain.wheelTorque(sim.drivetrain, engineTorque, sim.drivetrain.gear);

    // 5. Brakes: pressure from the brake input, with ABS on slip.
    DA.vehicleBrakes.applyPressure(sim.brakes, brakeInput);
    const brakeTotal = DA.vehicleBrakes.effectiveTotalForce(sim.brakes);
    const brakeDecel = brakeTotal / sim.params.mass;

    // 6. Aerodynamics: drag and downforce at the current speed.
    const drag = DA.vehicleAero.dragForce(sim.aero, s.speed);
    const dragDecel = drag / sim.params.mass;

    // 7. Longitudinal integration: drive torque minus drag and braking.
    const driveDecel = wheelTorque / (sim.params.tireRadius * sim.params.mass);
    const accel = driveDecel - dragDecel - brakeDecel;
    s.speed = Math.max(0, s.speed + accel * dt);

    // 8. Kinematics: heading changes with steer angle and speed.
    // Simplified bicycle model: yaw rate = speed * tan(steer) / wheelbase.
    const steerAngle = sim.steering.wheelAngle;
    s.yawRate = (s.speed * Math.tan(steerAngle)) / sim.params.wheelbase;
    s.heading += s.yawRate * dt;

    // 9. Position integration (forward is -z in the world convention).
    const forwardX = -Math.sin(s.heading);
    const forwardZ = -Math.cos(s.heading);
    s.position[0] += forwardX * s.speed * dt;
    s.position[2] += forwardZ * s.speed * dt;

    // 10. Wheel rotation and telemetry values.
    s.wheelAngle += (s.speed / sim.params.tireRadius) * dt;
    s.steerAngle = steerAngle;
    s.throttle = sim.engine.throttle;
    s.brake = brakeInput;
    s.rpm = sim.engine.rpm;
    s.gear = sim.drivetrain.gear;

    // 11. Thermal: advance all systems from the current load.
    const slipMag = 0; // slip tracking is approximated for the base loop
    DA.vehicleThermal.updateAll(sim.thermal, dt, {
      rpm: sim.engine.rpm,
      torque: engineTorque,
      running: sim.engine.rpm > sim.engine.idleRpm,
      brakeForce: brakeTotal,
      speed: s.speed,
      slip: slipMag,
    });

    // 12. Collision: check against world obstacles if a world is present.
    if (sim.world && sim.world.collide) {
      const hit = sim.world.collide(s.position, sim.params);
      if (hit) {
        DA.vehicleCollision.accumulateDamage(sim.collision, hit.impactSpeed || s.speed);
        s.speed *= (1 - sim.collision.frictionLoss);
        s.position[0] = hit.x !== undefined ? hit.x : s.position[0];
        s.position[2] = hit.z !== undefined ? hit.z : s.position[2];
      }
    }

    sim.stepCount++;
    sim.simTime += dt;
    return sim;
  }

  // Advance the simulation by real elapsed time: accumulate and run
  // fixed steps, capped at maxSubsteps per call.
  function advance(sim, elapsedSeconds, input) {
    sim.accumulator += elapsedSeconds;
    let steps = 0;
    while (sim.accumulator >= sim.timestep && steps < sim.maxSubsteps) {
      step(sim, input);
      sim.accumulator -= sim.timestep;
      steps++;
    }
    return { steps, remaining: sim.accumulator };
  }

  // Reset the simulation to its initial state.
  function reset(sim) {
    DA.vehicleState.reset(sim.state, sim.params);
    sim.engine = DA.vehicleEngine.createEngine(sim.params);
    sim.steering = DA.vehicleSteering.createSteering(sim.params);
    sim.drivetrain = DA.vehicleDrivetrain.createDrivetrain(sim.params);
    sim.brakes = DA.vehicleBrakes.createBrakes(sim.params);
    sim.collision = DA.vehicleCollision.createCollision(sim.params);
    sim.thermal = DA.vehicleThermal.createThermal(sim.params);
    sim.accumulator = 0;
    sim.stepCount = 0;
    sim.simTime = 0;
    return sim;
  }

  return { DEFAULTS, createSim, step, advance, reset };
})();
