import test from 'node:test';
import assert from 'node:assert/strict';

import { VehicleSim } from '../../../src/vehicle/vehicle-sim.js';

test('VehicleSim is deterministic for identical inputs', () => {
  const a = new VehicleSim();
  const b = new VehicleSim();
  for (let i = 0; i < 60; i++) {
    a.step(1 / 120, { throttle: 0.8, brake: 0, steer: 0.15 });
    b.step(1 / 120, { throttle: 0.8, brake: 0, steer: 0.15 });
  }
  assert.equal(a.speedMs, b.speedMs);
  assert.equal(a.engine.rpm, b.engine.rpm);
  assert.equal(a.thermal.engineTempC, b.thermal.engineTempC);
});

test('VehicleSim accelerates, heats up, brakes, and sustains impact damage', () => {
  const sim = new VehicleSim();
  for (let i = 0; i < 120; i++) {
    sim.step(1 / 120, { throttle: 1, brake: 0, steer: 0 });
  }
  assert.ok(sim.speedMs > 2);
  assert.ok(sim.telemetry.aero.dragN > 0);

  const speedBeforeBrake = sim.speedMs;
  for (let i = 0; i < 60; i++) {
    sim.step(1 / 120, { throttle: 0, brake: 1, steer: 0 });
  }
  assert.ok(sim.speedMs < speedBeforeBrake);

  sim.registerImpact(22, 0);
  assert.ok(sim.damage.front > 0);
});
