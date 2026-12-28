import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VEHICLES, getVehicle, vehicleProvenanceText } from '../src/vehicles.js';
import { createVehicleState, stepVehicle, SURFACES } from '../src/physics.js';

test('manufacturer-sourced Mustang record cites Ford and changes only documented fields', () => {
  const v = getVehicle('muscle-rwd');
  assert.equal(v.name, 'Ford Mustang GT Fastback (2024)');
  assert.equal(v.confidenceLabel, 'manufacturer for sourceFields only');
  assert.equal(v.sourceAccessed, '2026-12-28');
  assert.match(v.specSource, /^https:\/\/media\.ford\.com\//);
  assert.match(v.sourceVariant, /fastback, 6-speed manual/);
  assert.equal(v.mass, 1808);
  assert.equal(v.powerKw, 328);
  assert.equal(v.torqueNm, 540);
  assert.deepEqual(v.gears, [3.237, 2.104, 1.422, 1.0, 0.814, 0.622]);
  assert.equal(v.finalDrive, 3.55);
  assert.equal(v.length, 4.81);
  assert.equal(v.width, 1.916);
  assert.equal(v.height, 1.394);
  assert.equal(v.wheelbase, 2.719);
  for (const field of ['mass', 'powerKw', 'torqueNm', 'gears', 'finalDrive', 'length', 'width', 'height', 'wheelbase', 'drivetrain']) {
    assert.ok(v.sourceFields[field], `${field} has explicit source provenance`);
    assert.ok(!v.estimatedFields.includes(field), `${field} is not simultaneously estimated`);
  }
  for (const field of ['weightFront', 'redlineRpm', 'idleRpm', 'wheelRadius', 'brakeForce', 'grip', 'dragCd', 'frontalArea']) {
    assert.ok(v.estimatedFields.includes(field), `${field} remains explicitly estimated`);
  }
  const text = vehicleProvenanceText(v);
  assert.ok(text.includes(v.specSource));
  assert.ok(text.includes(v.sourceAccessed));
  assert.ok(text.includes('Estimated gameplay fields'));
  const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(mainSource, /vehicleProvenanceText\(v\)/, 'garage uses the provenance renderer');
});

test('only the documented Mustang entry leaves the estimated roster provenance', () => {
  const sourced = VEHICLES.filter(v => v.specSource);
  assert.equal(sourced.length, 1);
  assert.equal(sourced[0].id, 'muscle-rwd');
  for (const v of VEHICLES.filter(v => v.id !== 'muscle-rwd')) {
    assert.equal(v.confidence, 0.35, v.id);
    assert.equal(v.specSource, undefined, v.id);
    assert.match(v.note, /not verified factory data/, v.id);
  }
});

test('sourced Mustang completes a finite physics smoke drive', () => {
  const spec = getVehicle('muscle-rwd');
  const state = createVehicleState(spec);
  for (let i = 0; i < 240; i++) stepVehicle(state, spec, { throttle: 1 }, 1 / 120, SURFACES.asphalt, {});
  for (const key of ['speed', 'rpm', 'yawRate', 'heading', 'x', 'z', 'distance']) {
    assert.ok(Number.isFinite(state[key]), `${key} stays finite`);
  }
  assert.ok(state.speed > 0.5);
  assert.ok(state.distance > 0);
});
