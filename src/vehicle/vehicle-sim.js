/**
 * Unified DOM-free vehicle simulation kernel composing Tasks 4.1.2.1–4.1.11.1.
 */

import { computeCgDistances, computeDynamicAxleLoads, computeLateralLoadTransfer } from './mass.js';
import { computeSlipAngle, computeSlipRatio, computeTireForces } from './tires.js';
import { createWheelSuspensionState, stepWheelSuspension } from './suspension.js';
import { computeAckermannAngles, computeSelfAligningTorque, stepSteeringState } from './steering.js';
import { stepEngine } from './engine.js';
import { computeWheelTorque, distributeDifferentialTorque } from './drivetrain.js';
import { computeBrakeForces } from './braking.js';
import { computeAeroForces } from './aero.js';
import { applyImpact, computePowerMultiplier, createDamageState } from './damage.js';
import { createThermalState, stepThermalState } from './thermal.js';

export class VehicleSim {
  constructor(spec = {}) {
    this.spec = {
      massKg: 1650,
      frontWeightRatio: 0.52,
      wheelbaseM: 2.72,
      trackWidthM: 1.60,
      cgHeightM: 0.50,
      wheelRadiusM: 0.34,
      peakTorqueNm: 540,
      idleRpm: 800,
      redlineRpm: 7200,
      gearRatios: [3.24, 2.1, 1.42, 1.0, 0.81, 0.62],
      finalDrive: 3.55,
      dragCoeff: 0.32,
      frontalAreaM2: 2.2,
      downforceCoeff: 0.18,
      maxBrakeForceN: 16500,
      tireGrip: 1.05,
      diffType: 'lsd',
      ...spec,
    };

    this.speedMs = 0;
    this.lateralSpeedMs = 0;
    this.longAccelMs2 = 0;
    this.latAccelMs2 = 0;
    this.gear = 1;
    this.yawRateRadS = 0;

    this.engine = { rpm: this.spec.idleRpm, torqueNm: 0, limiterActive: false, powerKw: 0 };
    this.steering = { wheelAngleRad: 0, steeringWheelAngleRad: 0 };
    this.suspension = {
      fl: createWheelSuspensionState(0.08),
      fr: createWheelSuspensionState(0.08),
      rl: createWheelSuspensionState(0.08),
      rr: createWheelSuspensionState(0.08),
    };
    this.damage = createDamageState();
    this.thermal = createThermalState(22);
    this.cg = computeCgDistances(this.spec);
    this.telemetry = {};
  }

  registerImpact(impactSpeedMs, relativeAngleRad = 0, severityMult = 1.0) {
    applyImpact(this.damage, { impactSpeedMs, relativeAngleRad, severityMult });
  }

  step(dt, controls = {}, env = {}) {
    const { throttle = 0, brake = 0, steer = 0, handbrake = false, clutch = 1 } = controls;
    const { surfaceGrip = 1.0, ambientC = 22, absEnabled = true, slipstreamFactor = 0 } = env;

    // 1. Steering + Ackermann
    stepSteeringState(this.steering, {
      driverInput: steer,
      speedMs: this.speedMs,
      dt,
    });
    const ackermann = computeAckermannAngles(
      this.steering.wheelAngleRad,
      this.spec.wheelbaseM,
      this.spec.trackWidthM
    );

    // 2. Aerodynamics
    const aero = computeAeroForces({
      speedMs: this.speedMs,
      dragCoeff: this.spec.dragCoeff,
      frontalAreaM2: this.spec.frontalAreaM2,
      downforceCoeff: this.spec.downforceCoeff,
      slipstreamFactor,
    });

    // 3. Dynamic axle loads + lateral transfer
    const loads = computeDynamicAxleLoads({
      massKg: this.spec.massKg,
      frontWeightRatio: this.spec.frontWeightRatio,
      wheelbaseM: this.spec.wheelbaseM,
      cgHeightM: this.spec.cgHeightM,
      longAccelMs2: this.longAccelMs2,
      downforceFrontN: aero.frontDownforceN,
      downforceRearN: aero.rearDownforceN,
    });
    const latTransferN = computeLateralLoadTransfer({
      massKg: this.spec.massKg,
      trackWidthM: this.spec.trackWidthM,
      cgHeightM: this.spec.cgHeightM,
      latAccelMs2: this.latAccelMs2,
    });

    // 4. Suspension step (target compression responds to dynamic loads)
    const suspF = stepWheelSuspension(this.suspension.fl, { targetCompressionM: loads.frontLoadN / 64000, dt });
    const suspR = stepWheelSuspension(this.suspension.rl, { targetCompressionM: loads.rearLoadN / 64000, dt });

    // 5. Engine + Drivetrain
    const gearRatio = this.gear === 0 ? 0 : this.spec.gearRatios[Math.max(0, Math.min(this.spec.gearRatios.length - 1, this.gear - 1))];
    const wheelRpm = (this.speedMs / (2 * Math.PI * this.spec.wheelRadiusM)) * 60;
    const targetRpm = gearRatio > 0 ? Math.max(this.spec.idleRpm, wheelRpm * gearRatio * this.spec.finalDrive) : null;
    stepEngine(this.engine, {
      throttle,
      targetRpmFromWheels: targetRpm,
      idleRpm: this.spec.idleRpm,
      redlineRpm: this.spec.redlineRpm,
      peakTorqueNm: this.spec.peakTorqueNm * computePowerMultiplier(this.damage),
      dt,
    });
    const wheelTorqueNm = computeWheelTorque({
      engineTorqueNm: this.engine.torqueNm,
      gearRatio,
      finalDrive: this.spec.finalDrive,
      clutchEngagement: clutch,
    });
    const diffTorque = distributeDifferentialTorque({
      totalTorqueNm: wheelTorqueNm,
      leftWheelSpeedRadS: this.speedMs / this.spec.wheelRadiusM,
      rightWheelSpeedRadS: this.speedMs / this.spec.wheelRadiusM,
      type: this.spec.diffType,
    });
    const rawDriveForceN = wheelTorqueNm / this.spec.wheelRadiusM;

    // 6. Brakes
    const brakes = computeBrakeForces({
      brakeInput: brake,
      handbrake,
      maxBrakeForceN: this.spec.maxBrakeForceN,
      frontLoadN: loads.frontLoadN,
      rearLoadN: loads.rearLoadN,
      mu: this.spec.tireGrip * surfaceGrip,
      discTempC: this.thermal.brakeTempC,
      absEnabled,
    });

    // 7. Tire forces
    const slipRatio = computeSlipRatio(this.speedMs + throttle * 0.6, this.speedMs);
    const slipAngleRad = computeSlipAngle(this.lateralSpeedMs, this.speedMs);
    const tires = computeTireForces({
      verticalLoadN: loads.rearLoadN,
      baseMu: this.spec.tireGrip,
      surfaceGrip,
      slipRatio,
      slipAngleRad,
    });

    // 8. Longitudinal integration
    const netLongForceN =
      rawDriveForceN -
      Math.sign(this.speedMs || 1) * (aero.dragN + (Math.abs(this.speedMs) > 0.05 ? brakes.totalBrakeN : 0));
    this.longAccelMs2 = netLongForceN / this.spec.massKg;
    this.speedMs = Math.max(0, this.speedMs + this.longAccelMs2 * dt);

    // 9. Lateral yaw & self-aligning torque
    this.yawRateRadS = (this.speedMs / this.spec.wheelbaseM) * Math.tan(this.steering.wheelAngleRad);
    this.latAccelMs2 = this.yawRateRadS * this.speedMs;
    const satNm = computeSelfAligningTorque({
      steerAngleRad: this.steering.wheelAngleRad,
      lateralForceN: tires.fyN,
      speedMs: this.speedMs,
    });

    // 10. Thermal systems
    stepThermalState(this.thermal, {
      ambientC,
      throttle,
      brakeInput: brake,
      speedMs: this.speedMs,
      slipRatio: Math.abs(slipRatio),
      dt,
    });

    this.telemetry = {
      speedMs: this.speedMs,
      speedMph: this.speedMs * 2.23694,
      rpm: this.engine.rpm,
      torqueNm: this.engine.torqueNm,
      powerKw: this.engine.powerKw,
      gear: this.gear,
      loads,
      latTransferN,
      ackermann,
      satNm,
      aero,
      brakes,
      tires,
      diffTorque,
      suspFrontN: suspF.forceN,
      suspRearN: suspR.forceN,
      damage: { ...this.damage },
      thermal: { ...this.thermal },
    };

    return this.telemetry;
  }
}
