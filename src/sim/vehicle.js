// Unified vehicle dynamics solver.
// Coherent physics model across Arcade, Assisted, Simulation, and Hardcore profiles.

import { GRAVITY, DEG_TO_RAD, clamp, wrapAngle } from '../core/math.js';
import { queryRoadAt, getHighwayCenterX, getHighwayTangent } from '../world/road-network.js';
import { getWeatherState } from '../world/weather.js';
import { computeTireForce, updateTireThermalAndWear } from './tire.js';
import { computeWheelDriveTorque, computeAxleTorqueSplit, updateAutoTransmission } from './powertrain.js';
import { getVehicleById } from './vehicles-db.js';

export const SIM_PROFILES = {
  arcade:     { id: 'arcade',     label: 'Arcade',     abs: true,  tc: true,  esc: true,  steeringAssist: 0.65, gripMult: 1.22, wearScale: 0.0,  autoShift: true },
  assisted:   { id: 'assisted',   label: 'Assisted',   abs: true,  tc: true,  esc: true,  steeringAssist: 0.35, gripMult: 1.05, wearScale: 0.25, autoShift: true },
  simulation: { id: 'simulation', label: 'Simulation', abs: true,  tc: false, esc: false, steeringAssist: 0.0,  gripMult: 1.00, wearScale: 1.0,  autoShift: false },
  hardcore:   { id: 'hardcore',   label: 'Hardcore',   abs: false, tc: false, esc: false, steeringAssist: 0.0,  gripMult: 0.96, wearScale: 1.8,  autoShift: false },
};

export function createVehicleState(vehicleId = 'muscle_gt', seed = 20261228) {
  const spec = getVehicleById(vehicleId);
  const startZ = 20;
  const startX = getHighwayCenterX(startZ) + 2.8;
  const tangent = getHighwayTangent(startZ);
  const road = queryRoadAt(startX, startZ, seed);

  return {
    spec,
    x: startX,
    y: road.height,
    z: startZ,
    vx: 0,
    vz: 0,
    heading: tangent.yaw,
    yawRate: 0,
    speed: 0,
    longSpeed: 0,
    latSpeed: 0,
    longAccel: 0,
    latAccel: 0,
    pitch: 0,
    roll: 0,
    steerAngle: 0,
    gear: 1,
    rpm: spec.idleRpm,
    throttle: 0,
    brake: 0,
    handbrake: 0,
    frontLoadN: spec.massKg * GRAVITY * spec.frontWeightDist,
    rearLoadN: spec.massKg * GRAVITY * (1 - spec.frontWeightDist),
    tireTempC: 45,
    tireWear: 0,
    slipMagnitude: 0,
    wheelSpinAngle: 0,
    absActive: false,
    tcActive: false,
    escActive: false,
    surface: road.surface,
    surfaceFriction: road.friction,
    onRoad: road.onRoad,
    roadType: road.roadType,
    damage: 0,
    distanceM: 0,
    topSpeedMps: 0,
    engineTorqueNm: 0,
    brakeGlow: 0,
    shiftCooldown: 0,
  };
}

export function stepVehicle(state, control, dt, options = {}) {
  const seed = options.seed ?? 20261228;
  const profile = SIM_PROFILES[options.simProfile || 'assisted'] || SIM_PROFILES.assisted;
  const spec = state.spec;

  state.throttle = clamp(control.throttle ?? 0, 0, 1);
  state.brake = clamp(control.brake ?? 0, 0, 1);
  state.handbrake = clamp(control.handbrake ?? 0, 0, 1);
  state.shiftCooldown = Math.max(0, state.shiftCooldown - dt);

  // Query road surface at vehicle position and apply weather wetness.
  const weather = getWeatherState(options.weather || 'clear');
  const road = queryRoadAt(state.x, state.z, seed);
  state.surface = weather.rainIntensity > 0 ? `${road.surface}_wet` : road.surface;
  state.surfaceFriction = road.friction * weather.gripMultiplier;
  state.onRoad = road.onRoad;
  state.roadType = road.roadType;

  // Steering input with Ackermann-like max angle & high-speed linearity.
  const steerInput = clamp(control.steer ?? 0, -1, 1);
  const speedSteerScale = clamp(1.0 - state.speed * 0.011, 0.36, 1.0);
  const targetSteer = steerInput * spec.maxSteerDeg * DEG_TO_RAD * speedSteerScale;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, dt * 11.0);

  // Forward and right unit vectors in world XZ plane.
  const sinH = Math.sin(state.heading);
  const cosH = Math.cos(state.heading);
  const fwdX = sinH, fwdZ = cosH;
  const rightX = cosH, rightZ = -sinH;

  // Decompose world velocity into vehicle-local longitudinal & lateral components.
  state.longSpeed = state.vx * fwdX + state.vz * fwdZ;
  state.latSpeed = state.vx * rightX + state.vz * rightZ;
  state.speed = Math.hypot(state.vx, state.vz);

  // Transmission shifting.
  const useAuto = options.autoShift !== undefined ? options.autoShift : profile.autoShift;
  if (control.shiftUp && state.shiftCooldown <= 0 && state.gear < spec.gearRatios.length - 1) {
    state.gear += 1;
    state.shiftCooldown = 0.2;
  } else if (control.shiftDown && state.shiftCooldown <= 0 && state.gear > 1) {
    state.gear -= 1;
    state.shiftCooldown = 0.2;
  } else if (useAuto) {
    state.gear = updateAutoTransmission(spec, state.gear, state.rpm, state.speed, state.throttle);
  }

  // Engine RPM coupled to wheel speed + gear ratio.
  const gearRatio = spec.gearRatios[state.gear] || 1;
  const wheelRpm = (Math.abs(state.longSpeed) / (2 * Math.PI * spec.wheelRadiusM)) * 60;
  const coupledRpm = wheelRpm * gearRatio * spec.finalDrive;
  const targetRpm = Math.max(spec.idleRpm + state.throttle * 950, coupledRpm);
  state.rpm += (Math.min(targetRpm, spec.redlineRpm + 120) - state.rpm) * Math.min(1, dt * 14);

  // Static weight + aerodynamic downforce + dynamic longitudinal load transfer.
  const aeroSpeedSq = state.speed * state.speed;
  const downforceN = 0.5 * 1.225 * spec.downforceCoeff * spec.frontalAreaM2 * aeroSpeedSq;
  const dragN = 0.5 * 1.225 * spec.dragCoeff * spec.frontalAreaM2 * aeroSpeedSq;
  const totalWeightN = spec.massKg * GRAVITY + downforceN;

  const loadTransferLong = (spec.massKg * state.longAccel * spec.cgHeightM) / spec.wheelbaseM;
  state.frontLoadN = clamp(totalWeightN * spec.frontWeightDist - loadTransferLong, totalWeightN * 0.15, totalWeightN * 0.85);
  state.rearLoadN = clamp(totalWeightN - state.frontLoadN, totalWeightN * 0.15, totalWeightN * 0.85);

  // Drive torque & drivetrain split.
  let effectiveThrottle = state.throttle;
  state.tcActive = false;
  if (profile.tc && state.slipMagnitude > 1.35 && state.throttle > 0.2) {
    effectiveThrottle *= 0.55;
    state.tcActive = true;
  }
  const { wheelTorqueNm, engineTorqueNm } = computeWheelDriveTorque(spec, state.gear, state.rpm, effectiveThrottle);
  state.engineTorqueNm = engineTorqueNm;
  const { front: frontDriveTorque, rear: rearDriveTorque } = computeAxleTorqueSplit(spec.drivetrain, wheelTorqueNm);

  // Braking & ABS modulation.
  let brakeEff = state.brake;
  state.absActive = false;
  if (profile.abs && state.brake > 0.7 && state.speed > 4 && state.slipMagnitude > 1.55) {
    brakeEff *= 0.72;
    state.absActive = true;
  }
  const brakeForceTotal = brakeEff * (spec.brakeMaxNm / spec.wheelRadiusM);
  const frontBrakeForce = brakeForceTotal * spec.brakeBiasFront;
  const rearBrakeForce = brakeForceTotal * (1 - spec.brakeBiasFront) + state.handbrake * 9500;
  state.brakeGlow = clamp(state.brakeGlow + (brakeEff * state.speed * 0.015 - state.brakeGlow * 0.35) * dt, 0, 1);

  // Slip angles for front and rear axles.
  const denom = Math.max(Math.abs(state.longSpeed), 2.5);
  const aFront = spec.wheelbaseM * (1 - spec.frontWeightDist);
  const bRear = spec.wheelbaseM * spec.frontWeightDist;
  const slipAngleFront = Math.atan2(state.latSpeed + aFront * state.yawRate, denom) - state.steerAngle;
  const slipAngleRear = Math.atan2(state.latSpeed - bRear * state.yawRate, denom);

  const driveForceFront = frontDriveTorque / spec.wheelRadiusM;
  const driveForceRear = rearDriveTorque / spec.wheelRadiusM;

  // Longitudinal slip estimate.
  const slipRatioFront = clamp((driveForceFront - Math.sign(state.longSpeed) * frontBrakeForce) / Math.max(state.frontLoadN * 2.2, 500), -1.8, 1.8);
  const slipRatioRear = clamp((driveForceRear - Math.sign(state.longSpeed) * rearBrakeForce) / Math.max(state.rearLoadN * 2.2, 500), -1.8, 1.8);

  const peakGrip = spec.tireGripPeak * profile.gripMult;
  const tireFront = computeTireForce({
    normalLoadN: state.frontLoadN,
    slipRatio: slipRatioFront,
    slipAngleRad: -slipAngleFront,
    surfaceFriction: state.surfaceFriction,
    peakGrip,
    tempC: state.tireTempC,
    wear: state.tireWear,
  });
  const tireRear = computeTireForce({
    normalLoadN: state.rearLoadN,
    slipRatio: slipRatioRear,
    slipAngleRad: -slipAngleRear,
    surfaceFriction: state.surfaceFriction,
    peakGrip,
    tempC: state.tireTempC,
    wear: state.tireWear,
  });

  state.slipMagnitude = Math.max(tireFront.combinedSlip, tireRear.combinedSlip);
  const thermal = updateTireThermalAndWear(state.tireTempC, state.tireWear, state.slipMagnitude, state.speed, dt, profile.wearScale);
  state.tireTempC = thermal.tempC;
  state.tireWear = thermal.wear;

  // Sum longitudinal and lateral forces.
  const rollingResN = (road.rollingResistance + weather.rollingResBonus) * totalWeightN * Math.sign(state.longSpeed);
  const netFx =
    (driveForceFront + driveForceRear) * Math.min(1, peakGrip * state.surfaceFriction) -
    Math.sign(state.longSpeed) * (frontBrakeForce + rearBrakeForce) -
    dragN * Math.sign(state.longSpeed) -
    rollingResN;

  const latScale = Math.abs(state.longSpeed) < 0.8 ? Math.abs(state.longSpeed) / 0.8 : 1.0;
  const netFy = (tireFront.fy * Math.cos(state.steerAngle) + tireRear.fy) * latScale;

  // Compute accelerations in vehicle frame.
  state.longAccel = netFx / spec.massKg;
  state.latAccel = netFy / spec.massKg;

  // Rotate local forces into world frame and integrate velocity.
  const worldAx = fwdX * state.longAccel + rightX * state.latAccel;
  const worldAz = fwdZ * state.longAccel + rightZ * state.latAccel;

  state.vx += worldAx * dt;
  state.vz += worldAz * dt;

  // Prevent braking from reversing direction when nearly stopped.
  const newLongSpeed = state.vx * fwdX + state.vz * fwdZ;
  if (state.brake > 0.1 && state.throttle < 0.05 && Math.sign(newLongSpeed) !== Math.sign(state.longSpeed) && Math.abs(state.longSpeed) < 1.8) {
    state.vx = 0;
    state.vz = 0;
  }

  // Yaw dynamics with optional ESC damping.
  const inertiaYaw = spec.massKg * (spec.wheelbaseM * spec.wheelbaseM + spec.trackWidthM * spec.trackWidthM) * 0.18;
  let yawTorque = (aFront * tireFront.fy * Math.cos(state.steerAngle) - bRear * tireRear.fy) * latScale;
  state.escActive = false;
  if (profile.esc && Math.abs(state.yawRate) > 0.85 && state.speed > 8) {
    yawTorque -= Math.sign(state.yawRate) * 2800;
    state.escActive = true;
  }
  state.yawRate += (yawTorque / inertiaYaw) * dt;
  state.yawRate *= Math.max(0, 1 - dt * (1.8 + profile.steeringAssist * 2.4));

  state.heading = wrapAngle(state.heading + state.yawRate * dt);

  // Position integration.
  const prevX = state.x;
  const prevZ = state.z;
  state.x += state.vx * dt;
  state.z += state.vz * dt;
  state.y = queryRoadAt(state.x, state.z, seed).height;
  state.distanceM += Math.hypot(state.x - prevX, state.z - prevZ);
  state.topSpeedMps = Math.max(state.topSpeedMps, state.speed);

  // Body pitch/roll visual suspension response.
  const targetPitch = clamp(-state.longAccel * 0.0045, -0.07, 0.07);
  const targetRoll = clamp(state.latAccel * 0.0065, -0.09, 0.09);
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 8.0);
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 8.0);

  state.wheelSpinAngle += (state.longSpeed / spec.wheelRadiusM) * dt;

  return state;
}
