// Powertrain: engine torque curve, RPM, rev limiter, transmission gears,
// final drive, and FWD/RWD/AWD torque split.

import { clamp } from '../core/math.js';

export function evaluateEngineTorque(spec, rpm, throttle) {
  const normRpm = clamp(rpm / spec.redlineRpm, 0, 1.08);
  const peakNorm = spec.peakTorqueRpm / spec.redlineRpm;
  // Smooth bell-shaped torque curve preserving low-end driveability.
  const dist = (normRpm - peakNorm) / 0.55;
  const curve = clamp(1.0 - dist * dist * 0.58, 0.48, 1.0);
  const revCut = rpm >= spec.redlineRpm ? 0.0 : rpm >= spec.redlineRpm - 180 ? 0.35 : 1.0;
  const engineBraking = throttle < 0.05 ? -0.14 * spec.peakTorqueNm * normRpm : 0;
  return spec.peakTorqueNm * curve * throttle * revCut + engineBraking;
}

export function computeWheelDriveTorque(spec, gear, rpm, throttle) {
  if (gear <= 0 || gear >= spec.gearRatios.length) {
    return { wheelTorqueNm: 0, engineTorqueNm: 0 };
  }
  const engineTorqueNm = evaluateEngineTorque(spec, rpm, throttle);
  const totalRatio = spec.gearRatios[gear] * spec.finalDrive;
  const drivetrainEfficiency = 0.89;
  const wheelTorqueNm = engineTorqueNm * totalRatio * drivetrainEfficiency;
  return { wheelTorqueNm, engineTorqueNm };
}

export function computeAxleTorqueSplit(drivetrain, totalTorqueNm) {
  if (drivetrain === 'FWD') return { front: totalTorqueNm, rear: 0 };
  if (drivetrain === 'AWD') return { front: totalTorqueNm * 0.42, rear: totalTorqueNm * 0.58 };
  return { front: 0, rear: totalTorqueNm };
}

export function updateAutoTransmission(spec, gear, rpm, speedMps, throttle) {
  const maxGear = spec.gearRatios.length - 1;
  let nextGear = gear;
  if (gear < 1) return 1;
  if (rpm > spec.redlineRpm * 0.88 && gear < maxGear && throttle > 0.25) {
    nextGear = gear + 1;
  } else if (rpm < spec.redlineRpm * 0.34 && gear > 1) {
    nextGear = gear - 1;
  } else if (speedMps < 1.2) {
    nextGear = 1;
  }
  return nextGear;
}
