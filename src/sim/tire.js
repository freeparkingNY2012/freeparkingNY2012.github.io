// Tire model: slip ratio, slip angle, load sensitivity, combined-slip Pacejka-like
// saturation curve, temperature window, and progressive wear.

import { clamp } from '../core/math.js';

export function computeTireForce(params) {
  const {
    normalLoadN,
    slipRatio,
    slipAngleRad,
    surfaceFriction = 1.0,
    peakGrip = 1.1,
    tempC = 85,
    wear = 0, // 0 = new, 1 = worn
  } = params;

  if (normalLoadN <= 1) {
    return { fx: 0, fy: 0, mu: 0, combinedSlip: 0 };
  }

  // Load sensitivity: heavier load yields slightly lower peak mu.
  const nominalLoad = 4200;
  const loadFactor = clamp(1.0 - 0.08 * ((normalLoadN - nominalLoad) / nominalLoad), 0.72, 1.18);

  // Temperature bell curve peaking near 85 C.
  const tempDelta = Math.abs(tempC - 85);
  const tempFactor = clamp(1.0 - tempDelta * 0.0022, 0.74, 1.02);

  // Wear penalty.
  const wearFactor = clamp(1.0 - wear * 0.28, 0.65, 1.0);

  const muPeak = peakGrip * surfaceFriction * loadFactor * tempFactor * wearFactor;

  // Pacejka-inspired Magic Formula curve.
  const sLong = clamp(slipRatio * 6.5, -12, 12);
  const sLat = clamp(Math.tan(slipAngleRad) * 6.2, -12, 12);
  const combined = Math.hypot(sLong, sLat);

  const B = 1.25;
  const C = 1.55;
  const muMag = muPeak * Math.sin(C * Math.atan(B * combined));

  if (combined < 1e-5) {
    return { fx: 0, fy: 0, mu: 0, combinedSlip: 0 };
  }

  return {
    fx: (sLong / combined) * muMag * normalLoadN,
    fy: (sLat / combined) * muMag * normalLoadN,
    mu: muMag,
    combinedSlip: combined,
  };
}

export function updateTireThermalAndWear(currentTempC, currentWear, slipMagnitude, speedMps, dt, wearScale = 1.0) {
  const ambientC = 22;
  const heatIn = slipMagnitude * Math.min(speedMps, 65) * 0.42 * dt;
  const cooling = (currentTempC - ambientC) * (0.045 + speedMps * 0.0025) * dt;
  const nextTemp = clamp(currentTempC + heatIn - cooling, ambientC, 165);
  const nextWear = clamp(currentWear + slipMagnitude * speedMps * 0.000018 * wearScale * dt, 0, 1);
  return { tempC: nextTemp, wear: nextWear };
}
