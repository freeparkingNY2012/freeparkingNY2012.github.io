import test from 'node:test';
import assert from 'node:assert/strict';

import { createThermalState, stepThermalState } from '../../../src/vehicle/thermal.js';

test('heavy braking raises brake disc temperature', () => {
  const th = createThermalState(22);
  const start = th.brakeTempC;
  for (let i = 0; i < 120; i++) {
    stepThermalState(th, { ambientC: 22, brakeInput: 1.0, speedMs: 35, dt: 1 / 60 });
  }
  assert.ok(th.brakeTempC > start);
});

test('temperatures remain finite and bounded above ambient', () => {
  const th = createThermalState(25);
  for (let i = 0; i < 200; i++) {
    stepThermalState(th, { ambientC: 25, throttle: 1, brakeInput: 0, speedMs: 60, slipRatio: 0.3, dt: 1 / 60 });
  }
  assert.ok(Number.isFinite(th.engineTempC) && th.engineTempC >= 25);
  assert.ok(Number.isFinite(th.brakeTempC) && th.brakeTempC >= 25);
  assert.ok(Number.isFinite(th.tireTempC) && th.tireTempC >= 25);
});
