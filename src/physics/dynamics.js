import { GRAVITY, clamp } from '../core/math.js';
import { computeSurfaceGrip } from './surface.js';

const AIR_DENSITY = 1.225;

export function computeStaticAxleLoads(spec) {
  const totalWeightN = spec.massKg * GRAVITY;
  const frontLoadN = totalWeightN * spec.frontWeightRatio;
  const rearLoadN = totalWeightN * (1 - spec.frontWeightRatio);
  return { totalWeightN, frontLoadN, rearLoadN };
}

export function computeEngineTorque(spec, rpm) {
  const ratio = clamp(rpm / spec.redlineRpm, 0.1, 1.0);
  // Smooth bell-shaped torque curve peaking near mid-high RPM.
  const curve = 0.62 + 0.38 * Math.sin(clamp((ratio - 0.12) / 0.88, 0, 1) * Math.PI * 0.86);
  return spec.peakTorqueNm * curve;
}

export class VehicleDynamics {
  constructor(spec) {
    this.setSpec(spec);
    this.reset(0, 0, 0, 0);
  }

  setSpec(spec) {
    this.spec = spec;
    const { totalWeightN, frontLoadN, rearLoadN } = computeStaticAxleLoads(spec);
    this.totalWeightN = totalWeightN;
    this.staticFrontLoadN = frontLoadN;
    this.staticRearLoadN = rearLoadN;
  }

  reset(x = 0, y = 0, z = 0, yaw = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
    this.vx = 0; // local lateral velocity (m/s)
    this.vz = 0; // local forward velocity (m/s)
    this.yawRate = 0;
    this.gear = 1; // -1 = R, 0 = N, 1..N = forward
    this.rpm = this.spec.idleRpm;
    this.steerAngle = 0;
    this.longAccel = 0;
    this.latAccel = 0;
    this.frontLoadN = this.staticFrontLoadN;
    this.rearLoadN = this.staticRearLoadN;
    this.wheelSpin = 0;
    this.surface = 'asphalt';
    this.slipRatio = 0;
    this.absActive = false;
    this.tcActive = false;
    this.escActive = false;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.braking = false;
  }

  shiftUp() {
    if (this.gear < this.spec.gearRatios.length) {
      this.gear = this.gear <= 0 ? 1 : this.gear + 1;
    }
  }

  shiftDown() {
    if (this.gear > -1) {
      this.gear -= 1;
    }
  }

  step(dt, controls, world, settings, weatherGrip = 1.0, simGripMult = 1.0) {
    const spec = this.spec;
    const speed = Math.hypot(this.vx, this.vz);
    const speedKmh = speed * 3.6;

    // Steering response with speed sensitivity
    const speedFactor = clamp(1.0 - speedKmh / 340, 0.34, 1.0);
    const targetSteer = controls.steer * spec.maxSteerRad * speedFactor * (settings.steerSensitivity || 1.0);
    const steerRate = 4.2;
    this.steerAngle += clamp(targetSteer - this.steerAngle, -steerRate * dt, steerRate * dt);

    // Query road surface (single source of truth)
    const surf = world.getSurfaceAt(this.x, this.z);
    this.surface = surf.surface;
    const mu = computeSurfaceGrip(surf.grip, weatherGrip, spec.tireGrip, simGripMult);

    // Aerodynamic drag & downforce
    const aeroDragN = 0.5 * AIR_DENSITY * spec.dragCoeff * spec.frontalAreaM2 * speed * speed;
    const downforceN = 0.5 * AIR_DENSITY * spec.downforceCoeff * spec.frontalAreaM2 * speed * speed;

    // Automatic transmission shifting
    if (settings.autoShift) {
      if (this.vz < -0.5 && controls.throttle > 0.1) {
        this.gear = 1;
      } else if (speed < 1.5 && controls.brake > 0.4 && controls.throttle < 0.1 && this.gear >= 0) {
        this.gear = -1;
      } else if (this.gear === -1 && controls.throttle > 0.1 && speed < 1.5) {
        this.gear = 1;
      } else if (this.gear >= 1) {
        if (this.rpm > spec.redlineRpm * 0.90 && this.gear < spec.gearRatios.length) {
          this.gear += 1;
        } else if (this.rpm < spec.redlineRpm * 0.40 && this.gear > 1) {
          this.gear -= 1;
        }
      }
    }

    // RPM from wheel speed
    const activeRatio =
      this.gear === -1
        ? -spec.gearRatios[0] * spec.finalDrive
        : this.gear === 0
          ? 0
          : spec.gearRatios[this.gear - 1] * spec.finalDrive;

    const wheelRpm = (this.vz / (2 * Math.PI * spec.wheelRadiusM)) * 60;
    const targetRpm = activeRatio === 0
      ? spec.idleRpm + controls.throttle * (spec.redlineRpm - spec.idleRpm) * 0.75
      : Math.max(spec.idleRpm, Math.abs(wheelRpm * activeRatio));
    this.rpm += clamp(targetRpm - this.rpm, -5500 * dt, 6000 * dt);
    this.rpm = clamp(this.rpm, spec.idleRpm, spec.redlineRpm * 1.03);

    // Engine drive force
    let throttle = clamp(controls.throttle, 0, 1);
    let driveForceN = 0;
    if (activeRatio !== 0) {
      const engineTorque = computeEngineTorque(spec, this.rpm);
      driveForceN = (engineTorque * throttle * activeRatio * 0.88) / spec.wheelRadiusM;
      if (this.rpm >= spec.redlineRpm) driveForceN *= 0.2;
    }

    // Braking force
    let brakeInput = clamp(controls.brake, 0, 1);
    this.braking = brakeInput > 0.08 && this.vz > 0.5;
    if (this.gear === -1 && brakeInput > 0.08 && this.vz <= 0.5) {
      // Pressing brake while stopped in reverse engages throttle backwards smoothly
      driveForceN = Math.min(driveForceN, -spec.peakTorqueNm * 2.5 * brakeInput / spec.wheelRadiusM);
      brakeInput = 0;
    }
    let brakeForceN = brakeInput * spec.brakeForceN;
    if (controls.handbrake) {
      brakeForceN += spec.brakeForceN * 0.55;
    }

    // Longitudinal load transfer
    const weightTransferN = (spec.massKg * this.longAccel * spec.cgHeightM) / spec.wheelbaseM;
    this.frontLoadN = clamp(this.staticFrontLoadN - weightTransferN + downforceN * 0.45, 500, this.totalWeightN * 1.8);
    this.rearLoadN = clamp(this.staticRearLoadN + weightTransferN + downforceN * 0.55, 500, this.totalWeightN * 1.8);

    // Driven axle grip limit (TC)
    const drivenLoadN =
      spec.drivetrain === 'FWD'
        ? this.frontLoadN
        : spec.drivetrain === 'RWD'
          ? this.rearLoadN
          : this.frontLoadN + this.rearLoadN;
    const maxDriveTractionN = mu * drivenLoadN;

    this.tcActive = false;
    if (Math.abs(driveForceN) > maxDriveTractionN) {
      if (settings.tc) {
        driveForceN = Math.sign(driveForceN) * maxDriveTractionN * 0.96;
        this.tcActive = true;
      } else {
        driveForceN = Math.sign(driveForceN) * maxDriveTractionN * 1.02;
      }
    }

    // Brake traction limit (ABS)
    const maxBrakeTractionN = mu * (this.frontLoadN + this.rearLoadN);
    this.absActive = false;
    if (brakeForceN > maxBrakeTractionN) {
      if (settings.abs) {
        brakeForceN = maxBrakeTractionN * 0.95;
        this.absActive = true;
      } else {
        brakeForceN = maxBrakeTractionN * 0.85;
      }
    }

    // Road grade resistance
    const grade = world.getRoadGrade(this.z);
    const gradeForceN = spec.massKg * GRAVITY * Math.sin(Math.atan(grade)) * Math.cos(this.yaw);

    // Rolling resistance
    const rollingN = 0.015 * this.totalWeightN * Math.sign(this.vz);
    const dragSign = this.vz >= 0 ? 1 : -1;
    let netLongForceN = driveForceN - dragSign * (aeroDragN + rollingN) - gradeForceN;
    if (Math.abs(this.vz) > 0.05) {
      netLongForceN -= Math.sign(this.vz) * brakeForceN;
    } else if (Math.abs(driveForceN) < brakeForceN) {
      netLongForceN = 0;
      this.vz = 0;
    }

    const ax = netLongForceN / spec.massKg;
    this.longAccel = ax;
    this.vz += ax * dt;
    if (Math.abs(this.vz) < 0.02 && brakeInput > 0.1 && throttle < 0.05) {
      this.vz = 0;
    }

    // Lateral bicycle-model handling
    const forwardSpeed = Math.max(0.5, Math.abs(this.vz));
    const angularVelTarget = (this.vz / spec.wheelbaseM) * Math.tan(this.steerAngle);
    const maxLatAccel = mu * GRAVITY;
    let desiredLatAccel = angularVelTarget * this.vz;
    this.escActive = false;

    if (Math.abs(desiredLatAccel) > maxLatAccel) {
      if (settings.esc) {
        desiredLatAccel = Math.sign(desiredLatAccel) * maxLatAccel * 0.92;
        this.escActive = true;
      } else {
        desiredLatAccel = Math.sign(desiredLatAccel) * maxLatAccel;
      }
    }

    this.latAccel += (desiredLatAccel - this.latAccel) * clamp(10 * dt, 0, 1);
    const effectiveYawRate =
      Math.abs(this.vz) > 0.2
        ? clamp(this.latAccel / (this.vz >= 0 ? forwardSpeed : -forwardSpeed), -2.2, 2.2)
        : 0;
    this.yawRate = effectiveYawRate;
    this.yaw += this.yawRate * dt;

    // Slight lateral drift damping (higher slip on handbrake / low grip)
    const driftFactor = controls.handbrake ? 0.94 : 0.86;
    this.vx *= Math.pow(1 - driftFactor, dt * 10);
    if (controls.handbrake && Math.abs(this.vz) > 5) {
      this.vx += -Math.sign(this.steerAngle) * Math.abs(this.steerAngle) * 18 * dt;
    }

    this.slipRatio = clamp(Math.abs(this.vx) / (speed + 1.0) + (this.tcActive ? 0.2 : 0), 0, 1);

    // Integrate world position
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    this.x += (sinY * this.vz + cosY * this.vx) * dt;
    this.z += (cosY * this.vz - sinY * this.vx) * dt;
    this.y = world.getTerrainHeight(this.x, this.z);

    // Visual body pitch/roll & wheel spin
    this.bodyPitch += (clamp(-this.longAccel * 0.004, -0.07, 0.07) - this.bodyPitch) * Math.min(1, dt * 10);
    this.bodyRoll += (clamp(this.latAccel * 0.0055, -0.09, 0.09) - this.bodyRoll) * Math.min(1, dt * 10);
    this.wheelSpin += (this.vz / spec.wheelRadiusM) * dt;
  }
}
