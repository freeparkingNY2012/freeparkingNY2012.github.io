// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Fixed-step bicycle-model vehicle physics (longitudinal + lateral).
 * Pure JS, unit-testable in Node. Coupled to roadGraph for surface grip & elevation.
 */

const AIR_DENSITY = 1.225;
const GRAVITY = 9.81;

export function stepVehicle(state, input, dt, roadGraph, assists = { abs: true, tcs: true, autoGearbox: true }) {
  const { spec } = state;

  const throttle = Math.max(0, Math.min(1, input.throttle ?? 0));
  const brake = Math.max(0, Math.min(1, input.brake ?? 0));
  const handbrake = Math.max(0, Math.min(1, input.handbrake ?? 0));
  const steerInput = Math.max(-1, Math.min(1, input.steer ?? 0));

  state.throttle = throttle;
  state.brake = brake;
  state.handbrake = handbrake;

  // Speed-sensitive steering limit for high-speed stability
  const speedAbs = Math.abs(state.speed);
  const steerScale = 1 / (1 + speedAbs * 0.032);
  const targetSteer = steerInput * spec.maxSteerRad * steerScale;
  const steerRate = 5.5;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, steerRate * dt);

  // Query single-source-of-truth road surface
  const surf = roadGraph.querySurface(state.x, state.z);
  state.surface = surf.surface;

  // Longitudinal forces
  const maxDriveForce = (spec.maxPowerKw * 1000) / Math.max(speedAbs, 4.5);
  const gripLimit = spec.massKg * GRAVITY * surf.grip;
  let driveForce = 0;

  if (throttle > 0.01) {
    const raw = throttle * maxDriveForce * (state.gear === -1 ? -0.55 : 1);
    driveForce = assists.tcs ? Math.max(-gripLimit, Math.min(gripLimit, raw)) : raw;
  }

  let brakeForce = 0;
  if (brake > 0.01) {
    // Allow reverse when stopped and pressing brake
    if (speedAbs < 0.8 && throttle < 0.05 && state.speed <= 0.1) {
      state.gear = -1;
      driveForce = -brake * maxDriveForce * 0.4;
    } else {
      const sign = state.speed >= 0 ? -1 : 1;
      const rawBrake = sign * brake * spec.maxBrakeForceN;
      brakeForce = assists.abs ? Math.max(-gripLimit, Math.min(gripLimit, rawBrake)) : rawBrake;
    }
  } else if (throttle > 0.05 && state.gear === -1 && state.speed > -0.8) {
    state.gear = 1;
  }

  if (handbrake > 0.01) {
    const sign = state.speed >= 0 ? -1 : 1;
    brakeForce += sign * handbrake * gripLimit * 0.85;
  }

  // Aero drag + rolling resistance
  const dragForce = -0.5 * AIR_DENSITY * spec.dragCoeff * spec.frontalArea * state.speed * speedAbs;
  const rollForce = state.speed === 0 ? 0 : -Math.sign(state.speed) * spec.massKg * GRAVITY * surf.rollingResistance;

  const totalForce = driveForce + brakeForce + dragForce + rollForce;
  const accel = totalForce / spec.massKg;
  const prevSpeed = state.speed;
  state.speed += accel * dt;

  // Prevent sign-flip jitter when braking to a stop
  if (brake > 0.05 && throttle < 0.05 && Math.sign(prevSpeed) !== Math.sign(state.speed) && Math.abs(prevSpeed) < 1.5) {
    state.speed = 0;
  }

  // Clamp top speed safely
  state.speed = Math.max(-22, Math.min(92, state.speed));
  state.accelG = (state.speed - prevSpeed) / dt / GRAVITY;

  // Bicycle-model yaw rate
  const yawRate = (state.speed / spec.wheelbase) * Math.tan(state.steerAngle) * (handbrake > 0.1 ? 1.45 : 1.0);
  state.yaw += yawRate * dt;
  state.latG = (state.speed * yawRate) / GRAVITY;

  // Suspension body pitch (squat/dive) & roll (corner lean)
  const targetPitch = Math.max(-0.06, Math.min(0.06, -state.accelG * 0.032));
  const targetRoll = Math.max(-0.08, Math.min(0.08, -state.latG * 0.045));
  const suspRate = Math.min(1, 9.5 * dt);
  state.pitchRad += (targetPitch - state.pitchRad) * suspRate;
  state.rollRad += (targetRoll - state.rollRad) * suspRate;

  // Advance position (yaw = 0 faces -Z)
  const sinY = Math.sin(state.yaw);
  const cosY = Math.cos(state.yaw);
  const dx = -sinY * state.speed * dt;
  const dz = -cosY * state.speed * dt;
  state.x += dx;
  state.z += dz;
  state.y = surf.road.y;
  state.distanceM += Math.hypot(dx, dz);

  // Soft corridor guardrails (±55 m off centerline)
  const maxOffset = 55;
  const off = state.x - surf.road.x;
  if (Math.abs(off) > maxOffset) {
    state.x = surf.road.x + Math.sign(off) * maxOffset;
    state.speed *= 0.85;
  }

  // Wheel spin & automatic gearbox / RPM
  state.wheelSpin += (state.speed / spec.wheelRadius) * dt;
  const wheelRpm = (speedAbs / (2 * Math.PI * spec.wheelRadius)) * 60;

  if (assists.autoGearbox && state.gear >= 1) {
    const gRatio = spec.gearRatios[state.gear - 1];
    const estRpm = wheelRpm * gRatio * spec.finalDrive;
    if (estRpm > spec.redlineRpm * 0.92 && state.gear < spec.gearRatios.length) {
      state.gear++;
    } else if (estRpm < spec.redlineRpm * 0.36 && state.gear > 1) {
      state.gear--;
    }
  }

  const activeRatio = state.gear === -1 ? spec.gearRatios[0] : spec.gearRatios[Math.max(0, state.gear - 1)];
  const targetRpm = Math.max(
    spec.idleRpm,
    Math.min(spec.redlineRpm, wheelRpm * activeRatio * spec.finalDrive + throttle * 550)
  );
  state.rpm += (targetRpm - state.rpm) * Math.min(1, 10 * dt);

  return state;
}
