import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVehicleState, stepVehicle, SURFACES } from '../src/physics.js';
import { getVehicle } from '../src/vehicles.js';
import { createSuspensionState, ensureSuspensionState, stepSuspension, suspensionVisual, SUSPENSION_CORNERS } from '../src/suspension.js';

const spec = getVehicle('daily-awn');
const idle = { throttle: 0, brake: 0, steer: 0, handbrake: false };

function suspensionState() {
  const state = createVehicleState(spec);
  state.speed = 18;
  state.axleLoadF = 0.54;
  state.axleLoadR = 0.46;
  return state;
}
function settle(state, seconds = 1) {
  for (let i = 0; i < Math.round(seconds * 120); i++) stepSuspension(state, spec, 1 / 120, SURFACES.asphalt);
}

test('four-corner suspension starts finite and remains bounded', () => {
  const state = suspensionState();
  assert.deepEqual(Object.keys(state.suspension), SUSPENSION_CORNERS);
  for (let i = 0; i < 240; i++) stepSuspension(state, spec, 1 / 120, SURFACES.grass);
  for (const key of SUSPENSION_CORNERS) {
    const corner = state.suspension[key];
    assert.ok(Number.isFinite(corner.travel) && Number.isFinite(corner.velocity));
    assert.ok(corner.travel >= -0.055 && corner.travel <= 0.105);
  }
});

test('acceleration compresses the rear and braking compresses the front', () => {
  const accelerating = suspensionState();
  accelerating.axleLoadF = 0.42; accelerating.axleLoadR = 0.58;
  settle(accelerating);
  const a = suspensionVisual(accelerating);
  assert.ok((a.corners.rl + a.corners.rr) > (a.corners.fl + a.corners.fr));

  const braking = suspensionState();
  braking.axleLoadF = 0.66; braking.axleLoadR = 0.34;
  settle(braking);
  const b = suspensionVisual(braking);
  assert.ok((b.corners.fl + b.corners.fr) > (b.corners.rl + b.corners.rr));
});

test('cornering loads the outside corners and damping settles after a bump', () => {
  const turning = suspensionState();
  turning.yawRate = 0.18;
  settle(turning);
  const t = suspensionVisual(turning);
  assert.ok(t.corners.fl + t.corners.rl > t.corners.fr + t.corners.rr);

  const bumped = suspensionState();
  bumped.speed = 0;
  bumped.suspension = createSuspensionState();
  bumped.suspension.fl.travel = 0.09;
  settle(bumped, 2);
  assert.ok(Math.abs(bumped.suspension.fl.travel) < 0.01);
  assert.ok(Math.abs(bumped.suspension.fl.velocity) < 0.05);
});

test('vehicle integration initialises and steps suspension without NaNs', () => {
  const state = createVehicleState(spec);
  for (let i = 0; i < 240; i++) stepVehicle(state, spec, { ...idle, throttle: 0.8 }, 1 / 120, SURFACES.asphalt, { abs: true, tcs: true });
  ensureSuspensionState(state);
  for (const key of SUSPENSION_CORNERS) assert.ok(Number.isFinite(state.suspension[key].travel));
  const visual = suspensionVisual(state);
  assert.ok(Number.isFinite(visual.height) && Number.isFinite(visual.pitch) && Number.isFinite(visual.roll));
});
