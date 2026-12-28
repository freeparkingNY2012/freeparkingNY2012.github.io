import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WEATHER_STATES,
  createInitialWeatherState,
  createWeatherSystem,
  advanceWeather,
  advanceTimeOfDay,
  setWeather,
  weatherParameters,
} from '../../../src/world/weather.js';

function run(seed, steps = 100, dt = 7.5) {
  let state = createInitialWeatherState({ seed });
  for (let i = 0; i < steps; i += 1) state = advanceWeather(state, dt);
  return state;
}

test('initial state and transitions are deterministic for a seed', () => {
  const first = run('weather-seed');
  const second = run('weather-seed');
  assert.deepEqual(first, second);
  assert.notDeepEqual(first, run('another-weather-seed'));
  assert.ok(first.transition > 0);
  assert.ok(WEATHER_STATES.includes(first.weather));
});

test('weather intensity and parameters remain bounded over a long seeded sweep', () => {
  let state = createInitialWeatherState({ seed: 'weather-boundaries' });
  for (let i = 0; i < 2000; i += 1) {
    state = advanceWeather(state, 13.25);
    assert.ok(state.intensity >= 0 && state.intensity <= 1);
    for (const value of Object.values(state.parameters)) assert.ok(value >= 0 && value <= 1);
    assert.ok(state.timeOfDay >= 0 && state.timeOfDay < 24);
    if (state.weather === 'clear') assert.equal(state.intensity, 0);
  }
  assert.ok(state.transition > 10);
});

test('time progression wraps at 24 hours and supports deterministic large steps', () => {
  assert.ok(Math.abs(advanceTimeOfDay(23.5, 600) - 0.5) < 1e-9);
  assert.equal(advanceTimeOfDay(2, 0), 2);
  const initial = createInitialWeatherState({ seed: 'clock-seed', timeOfDay: 23, hoursPerSecond: 1 / 600 });
  const large = advanceWeather(initial, 1200);
  let chunked = initial;
  for (let i = 0; i < 120; i += 1) chunked = advanceWeather(chunked, 10);
  assert.ok(Math.abs(large.timeOfDay - chunked.timeOfDay) < 1e-9);
  assert.equal(large.weather, chunked.weather);
  assert.equal(large.transition, chunked.transition);
});

test('manual weather changes are bounded and the stateful wrapper is repeatable', () => {
  const initial = createInitialWeatherState({ seed: 'manual-weather', initialWeather: 'clear', timeOfDay: 12 });
  const rain = setWeather(initial, 'rain', 4);
  assert.equal(rain.intensity, 1);
  assert.equal(rain.parameters.rain, 1);
  assert.equal(rain.parameters.fog, 0);
  assert.equal(setWeather(rain, 'storm', 0.4).weather, 'rain');
  const a = createWeatherSystem({ seed: 'wrapper-seed' });
  const b = createWeatherSystem({ seed: 'wrapper-seed' });
  for (let i = 0; i < 20; i += 1) { a.update(5); b.advance(5); }
  assert.deepEqual(a.snapshot(), b.snapshot());
  assert.deepEqual(weatherParameters('snow', 0.5), { rain: 0, fog: 0, snow: 0.5, wind: 0.325 });
});

test('invalid time and weather inputs fail explicitly', () => {
  const state = createInitialWeatherState({ seed: 'invalid-weather' });
  assert.throws(() => advanceWeather(state, -1), /non-negative/);
  assert.throws(() => advanceWeather(state, Number.NaN), /finite/);
  assert.throws(() => setWeather(state, 'hurricane'), /unknown/);
  assert.throws(() => advanceTimeOfDay(0, 1, { hoursPerSecond: -1 }), /non-negative/);
});
