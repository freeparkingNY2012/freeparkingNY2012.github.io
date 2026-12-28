/**
 * Weather & time-of-day simulation state.
 * Requirements: SPEC §5.9 (Sky/atmosphere/weather), §6.10 (Weather & environment)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createWeatherState(overrides = {}) {
  return {
    timeOfDayHours: 14.0,
    ambientC: 22,
    rainIntensity: 0,
    fogDensity: 0.0016,
    wetness: 0,
    windSpeedMs: 3.0,
    ...overrides,
  };
}

/**
 * Step time-of-day and road wetness/drying state.
 */
export function stepWeatherState(state, dt, timeScale = 1.0) {
  const stepDt = clamp(toFinite(dt, 1 / 60), 0, 10);
  const scale = Math.max(0, toFinite(timeScale, 1.0));
  state.timeOfDayHours = (state.timeOfDayHours + (stepDt * scale) / 3600) % 24;
  if (state.timeOfDayHours < 0) state.timeOfDayHours += 24;

  const rain = clamp(toFinite(state.rainIntensity, 0), 0, 1);
  if (rain > 0.05) {
    state.wetness = clamp(state.wetness + rain * 0.08 * stepDt, 0, 1);
  } else {
    state.wetness = clamp(state.wetness - 0.015 * stepDt, 0, 1);
  }
  return state;
}

/**
 * Compute surface grip multiplier from current road wetness (1.0 dry -> 0.68 soaked).
 */
export function computeWeatherGripMultiplier(state) {
  const w = clamp(toFinite(state?.wetness, 0), 0, 1);
  return 1.0 - w * 0.32;
}

/**
 * Compute normalized sun direction vector from time of day (0..24 hours).
 */
export function computeSunDirection(timeOfDayHours = 12) {
  const h = ((toFinite(timeOfDayHours, 12) % 24) + 24) % 24;
  const angle = ((h - 6) / 12) * Math.PI; // 6am=0, noon=PI/2, 6pm=PI
  const sx = Math.cos(angle);
  const sy = Math.sin(angle);
  const sz = 0.35;
  const len = Math.hypot(sx, sy, sz) || 1;
  return [sx / len, sy / len, sz / len];
}
