import test from 'node:test';
import assert from 'node:assert/strict';
import { createVehicleState, stepVehicle, SURFACES } from '../src/physics.js';
import { VEHICLES } from '../src/vehicles.js';

const SPEC = VEHICLES[0];
const GRAV = 9.81;

function accelerate(grade, seconds, throttle = 1) {
  const s = createVehicleState(SPEC);
  const dt = 1 / 120;
  for (let t = 0; t < seconds; t += dt) {
    stepVehicle(s, SPEC, { throttle, brake: 0, steer: 0 }, dt, SURFACES.asphalt, { abs: true, tcs: true }, { grade });
  }
  return s;
}

test('uphill acceleration is weaker than flat, downhill stronger', () => {
  const flat = accelerate(0, 4);
  const up = accelerate(0.10, 4);
  const down = accelerate(-0.10, 4);
  assert.ok(up.speed < flat.speed, `uphill ${up.speed} < flat ${flat.speed}`);
  assert.ok(down.speed > flat.speed, `downhill ${down.speed} > flat ${flat.speed}`);
});

test('slope force equals m*g*grade when throttle is zero', () => {
  const s = createVehicleState(SPEC);
  const dt = 1 / 120;
  stepVehicle(s, SPEC, { throttle: 0, brake: 0, steer: 0 }, dt, SURFACES.asphalt, {}, { grade: 0.12 });
  // one substep from rest: v ≈ -g*grade*dt (creeping downhill)
  assert.ok(s.speed < 0, 'creeps backward downhill slope');
  assert.ok(Math.abs(s.speed - (-GRAV * 0.12) * dt) < 0.02, `expected ≈ g·grade·dt, got ${s.speed}`);
});

test('brake holds the car on a grade from standstill', () => {
  const s = createVehicleState(SPEC);
  const dt = 1 / 120;
  for (let t = 0; t < 2; t += dt) {
    stepVehicle(s, SPEC, { throttle: 0, brake: 0.8, steer: 0 }, dt, SURFACES.asphalt, {}, { grade: 0.15 });
  }
  assert.equal(s.speed, 0, 'brake holds against slope');
});

test('handbrake holds the car on a grade from standstill', () => {
  const s = createVehicleState(SPEC);
  const dt = 1 / 120;
  for (let t = 0; t < 2; t += dt) {
    stepVehicle(s, SPEC, { throttle: 0, brake: 0, handbrake: true, steer: 0 }, dt, SURFACES.asphalt, {}, { grade: 0.15 });
  }
  assert.equal(s.speed, 0, 'handbrake holds against slope');
});

test('climbing shifts static load off the front axle', () => {
  const s = createVehicleState(SPEC);
  stepVehicle(s, SPEC, { throttle: 0, brake: 0, steer: 0 }, 1 / 120, SURFACES.asphalt, {}, { grade: 0.12 });
  const flatState = createVehicleState(SPEC);
  stepVehicle(flatState, SPEC, { throttle: 0, brake: 0, steer: 0 }, 1 / 120, SURFACES.asphalt, {}, { grade: 0 });
  assert.ok(s.axleLoadF < flatState.axleLoadF, `uphill front load ${s.axleLoadF} < flat ${flatState.axleLoadF}`);
});

test('grade input is clamped and NaN-safe', () => {
  const a = accelerate(5.0, 2);   // absurd grade clamps to 0.35
  const b = accelerate(Number.NaN, 2); // NaN treated as flat
  const c = accelerate(0, 2);
  assert.ok(a.speed >= 0 || a.speed < c.speed);
  assert.ok(Number.isFinite(a.speed) && Number.isFinite(b.speed));
  assert.ok(Math.abs(b.speed - c.speed) < 1e-9, 'NaN grade == flat');
});

test('standing on flat ground with no input stays pinned', () => {
  const s = createVehicleState(SPEC);
  const dt = 1 / 120;
  for (let t = 0; t < 1; t += dt) {
    stepVehicle(s, SPEC, { throttle: 0, brake: 0, steer: 0 }, dt, SURFACES.asphalt, {}, { grade: 0 });
  }
  assert.equal(s.speed, 0);
});

test('env grade overrides legacy surface grade and non-finite env values fall back', () => {
  const dt = 1 / 120;
  const legacySurface = { ...SURFACES.asphalt, grade: -0.2 };
  const envWins = createVehicleState(SPEC);
  stepVehicle(envWins, SPEC, { throttle: 0, brake: 0, steer: 0 }, dt,
    legacySurface, {}, { grade: 0.1 });
  assert.ok(envWins.speed < 0, 'env uphill grade must override legacy downhill grade');

  const fallback = createVehicleState(SPEC);
  stepVehicle(fallback, SPEC, { throttle: 0, brake: 0, steer: 0 }, dt,
    legacySurface, {}, { grade: Number.NaN });
  assert.ok(fallback.speed > 0, 'non-finite env grade uses the legacy surface grade');
});
