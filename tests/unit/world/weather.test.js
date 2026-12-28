import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createWeatherState,
  stepWeatherState,
  computeWeatherGripMultiplier,
  computeSunDirection,
} from '../../../src/world/weather.js';

test('rain increases road wetness and reduces grip multiplier', () => {
  const w = createWeatherState({ rainIntensity: 1.0, wetness: 0 });
  const dryGrip = computeWeatherGripMultiplier(w);
  for (let i = 0; i < 100; i++) stepWeatherState(w, 0.1, 0);
  const wetGrip = computeWeatherGripMultiplier(w);
  assert.ok(w.wetness > 0.5);
  assert.ok(wetGrip < dryGrip);
});

test('clear weather dries wet road gradually', () => {
  const w = createWeatherState({ rainIntensity: 0, wetness: 0.8 });
  for (let i = 0; i < 100; i++) stepWeatherState(w, 0.2, 0);
  assert.ok(w.wetness < 0.8);
});

test('sun direction is normalized and peaks at solar noon', () => {
  const noon = computeSunDirection(12);
  const len = Math.hypot(noon[0], noon[1], noon[2]);
  assert.ok(Math.abs(len - 1) < 1e-6);
  assert.ok(noon[1] > 0.9);
  const midnight = computeSunDirection(0);
  assert.ok(midnight[1] < 0);
});
