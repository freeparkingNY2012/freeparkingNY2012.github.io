/**
 * Deterministic DOM-free weather and time-of-day state machine.
 *
 * Weather transitions are derived from the seed and transition counter, not
 * Math.random or wall-clock time. `advanceWeather` is pure: it returns a new
 * state and never mutates its input. Rendering and physics consume this data
 * separately; this module deliberately has no visual or surface side effects.
 */

import { hashSeed } from '../core/rng.js';

export const WEATHER_STATES = Object.freeze(['clear', 'rain', 'fog', 'snow']);
export const DEFAULT_HOURS_PER_SECOND = 1 / 600; // 600 real seconds per game hour
export const DEFAULT_WEATHER_DURATION = 300; // seconds; jittered deterministically

function clamp01(value) { return Math.max(0, Math.min(1, value)); }
function finite(value, label) {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite`);
  return value;
}
function unitHash(value) { return hashSeed(value) / 4294967295; }
function wrapHour(value) { return ((value % 24) + 24) % 24; }
function normalizeStateName(value) {
  const state = String(value ?? 'clear').toLowerCase();
  if (state === 'storm') return 'rain';
  if (!WEATHER_STATES.includes(state)) throw new Error(`unknown weather state: ${value}`);
  return state;
}

export function weatherParameters(weather, intensity = 0) {
  const type = normalizeStateName(weather);
  const amount = type === 'clear' ? 0 : clamp01(finite(intensity, 'intensity'));
  return {
    rain: type === 'rain' ? amount : 0,
    fog: type === 'fog' ? amount : 0,
    snow: type === 'snow' ? amount : 0,
    wind: clamp01(amount * (type === 'rain' ? 0.8 : type === 'snow' ? 0.65 : 0.35)),
  };
}

function durationFor(seed, transition, weather) {
  const base = weather === 'clear' ? 240 : weather === 'fog' ? 180 : 300;
  return base + unitHash(`${seed}:weather:duration:${transition}`) * 240;
}
function intensityFor(seed, transition, weather) {
  if (weather === 'clear') return 0;
  return 0.25 + unitHash(`${seed}:weather:intensity:${transition}`) * 0.75;
}
function nextWeather(seed, transition, current) {
  const currentIndex = WEATHER_STATES.indexOf(current);
  // Select one of the other three states, avoiding a no-op transition.
  const offset = 1 + Math.floor(unitHash(`${seed}:weather:next:${transition}`) * 3);
  return WEATHER_STATES[(currentIndex + offset) % WEATHER_STATES.length];
}

/** Create a serializable initial state from a seed and optional overrides. */
export function createInitialWeatherState({
  seed = 'drive-america',
  initialWeather = null,
  intensity = null,
  timeOfDay = null,
  hoursPerSecond = DEFAULT_HOURS_PER_SECOND,
} = {}) {
  finite(hoursPerSecond, 'hoursPerSecond');
  if (hoursPerSecond < 0) throw new Error('hoursPerSecond must be non-negative');
  const weather = initialWeather === null
    ? WEATHER_STATES[Math.floor(unitHash(`${seed}:weather:initial`) * WEATHER_STATES.length)]
    : normalizeStateName(initialWeather);
  const amount = intensity === null ? intensityFor(seed, 0, weather) : clamp01(finite(intensity, 'intensity'));
  const hour = timeOfDay === null ? unitHash(`${seed}:weather:time`) * 24 : wrapHour(finite(timeOfDay, 'timeOfDay'));
  return {
    seed: String(seed), weather, intensity: weather === 'clear' ? 0 : amount,
    parameters: weatherParameters(weather, amount), timeOfDay: hour,
    elapsed: 0, weatherElapsed: 0, weatherDuration: durationFor(seed, 0, weather),
    transition: 0, hoursPerSecond,
  };
}

/** Advance only the clock, returning an hour in [0, 24). */
export function advanceTimeOfDay(timeOfDay, dt, { hoursPerSecond = DEFAULT_HOURS_PER_SECOND } = {}) {
  finite(timeOfDay, 'timeOfDay');
  finite(dt, 'dt');
  finite(hoursPerSecond, 'hoursPerSecond');
  if (dt < 0 || hoursPerSecond < 0) throw new Error('dt and hoursPerSecond must be non-negative');
  return wrapHour(timeOfDay + dt * hoursPerSecond);
}

function withParameters(state) {
  return { ...state, parameters: weatherParameters(state.weather, state.intensity) };
}

/** Manually change weather while retaining the deterministic transition stream. */
export function setWeather(state, weather, intensity = null) {
  if (!state || typeof state !== 'object') throw new TypeError('weather state must be an object');
  const type = normalizeStateName(weather);
  const transition = (Number.isInteger(state.transition) ? state.transition : 0) + 1;
  const amount = intensity === null ? intensityFor(state.seed, transition, type) : clamp01(finite(intensity, 'intensity'));
  return withParameters({
    ...state,
    weather: type,
    intensity: type === 'clear' ? 0 : amount,
    transition,
    weatherElapsed: 0,
    weatherDuration: durationFor(state.seed, transition, type),
  });
}

/**
 * Advance weather and clock by `dt` seconds. Large steps may cross multiple
 * transitions; the same seed and total duration produce the same final state.
 */
export function advanceWeather(state, dt, { hoursPerSecond = null } = {}) {
  if (!state || typeof state !== 'object') throw new TypeError('weather state must be an object');
  finite(dt, 'dt');
  if (dt < 0) throw new Error('dt must be non-negative');
  const rate = hoursPerSecond ?? state.hoursPerSecond ?? DEFAULT_HOURS_PER_SECOND;
  finite(rate, 'hoursPerSecond');
  if (rate < 0) throw new Error('hoursPerSecond must be non-negative');
  let next = withParameters({
    ...state,
    timeOfDay: advanceTimeOfDay(state.timeOfDay, dt, { hoursPerSecond: rate }),
    elapsed: (Number.isFinite(state.elapsed) ? state.elapsed : 0) + dt,
    weatherElapsed: (Number.isFinite(state.weatherElapsed) ? state.weatherElapsed : 0) + dt,
    hoursPerSecond: rate,
  });
  let duration = Number.isFinite(next.weatherDuration) && next.weatherDuration > 0
    ? next.weatherDuration : DEFAULT_WEATHER_DURATION;
  let guard = 0;
  while (next.weatherElapsed >= duration) {
    if (guard++ > 100000) throw new Error('dt crosses too many weather transitions');
    const remainder = next.weatherElapsed - duration;
    const transition = (Number.isInteger(next.transition) ? next.transition : 0) + 1;
    const weather = nextWeather(next.seed, transition, next.weather);
    next = {
      ...next,
      weather,
      intensity: intensityFor(next.seed, transition, weather),
      transition,
      weatherElapsed: remainder,
      weatherDuration: durationFor(next.seed, transition, weather),
    };
    next = withParameters(next);
    duration = next.weatherDuration;
  }
  return next;
}

/** Stateful convenience wrapper; snapshots are plain serializable objects. */
export function createWeatherSystem(options = {}) {
  let state = createInitialWeatherState(options);
  const settings = { hoursPerSecond: options.hoursPerSecond ?? state.hoursPerSecond };
  return {
    get state() { return state; },
    update(dt) { state = advanceWeather(state, dt, settings); return state; },
    advance(dt) { return this.update(dt); },
    setWeather(weather, intensity = null) { state = setWeather(state, weather, intensity); return state; },
    snapshot() { return { ...state, parameters: { ...state.parameters } }; },
    reset() { state = createInitialWeatherState(options); return state; },
  };
}

export const createWeatherState = createInitialWeatherState;
export const updateWeather = advanceWeather;
export const createWeatherManager = createWeatherSystem;
