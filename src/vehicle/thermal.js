/**
 * Task 4.1.11.1 — Thermal systems (engine coolant, brake discs, and tire temperatures).
 * Requirements: PHY-0210 series (thermal)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createThermalState(ambientC = 22) {
  const t = toFinite(ambientC, 22);
  return {
    engineTempC: t + 10,
    brakeTempC: t,
    tireTempC: t,
    overheating: false,
  };
}

/**
 * Step engine, brake, and tire temperatures toward equilibrium with airflow cooling.
 */
export function stepThermalState(state, {
  ambientC = 22,
  throttle = 0,
  brakeInput = 0,
  speedMs = 0,
  slipRatio = 0,
  dt = 1 / 60,
}) {
  const stepDt = clamp(toFinite(dt, 1 / 60), 1e-5, 0.1);
  const amb = toFinite(ambientC, 22);
  const thr = clamp(toFinite(throttle, 0), 0, 1);
  const brk = clamp(toFinite(brakeInput, 0), 0, 1);
  const spd = Math.max(0, toFinite(speedMs, 0));
  const slip = clamp(toFinite(slipRatio, 0), 0, 1);

  const airflow = 0.25 + spd * 0.04;

  // Engine temperature
  const engHeat = thr * 14.0;
  const engCool = (state.engineTempC - (amb + 68)) * 0.028 * airflow;
  state.engineTempC = clamp(state.engineTempC + (engHeat - engCool) * stepDt, amb, 145);

  // Brake disc temperature
  const brkHeat = brk * spd * 1.9;
  const brkCool = (state.brakeTempC - amb) * 0.045 * airflow;
  state.brakeTempC = clamp(state.brakeTempC + (brkHeat - brkCool) * stepDt, amb, 900);

  // Tire temperature
  const tireHeat = slip * spd * 0.9 + spd * 0.08;
  const tireCool = (state.tireTempC - amb) * 0.032 * airflow;
  state.tireTempC = clamp(state.tireTempC + (tireHeat - tireCool) * stepDt, amb, 150);

  state.overheating = state.engineTempC > 112;
  return state;
}
