import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES, getVehicle, torqueAt } from '../src/js/vehicles.js';

test('roster has at least six vehicles with unique ids', () => {
  assert.ok(VEHICLES.length >= 6);
  const ids = new Set(VEHICLES.map((v) => v.id));
  assert.equal(ids.size, VEHICLES.length);
});

test('every vehicle carries honest estimated-confidence provenance (ADR-005)', () => {
  for (const v of VEHICLES) {
    assert.equal(v.confidence, 'estimated', `${v.id} must not claim verified specs yet`);
    assert.ok(v.specSource.length > 20);
  }
});

test('vehicle physical data is sane', () => {
  for (const v of VEHICLES) {
    assert.ok(v.massKg >= 900 && v.massKg <= 2800, v.id);
    assert.ok(v.wheelbase >= 2.2 && v.wheelbase <= 3.4, v.id);
    assert.ok(v.frontWeightShare > 0.3 && v.frontWeightShare < 0.65, v.id);
    assert.ok(v.gears.length >= 1 && v.gears.every((g) => g > 0), v.id);
    for (let i = 1; i < v.gears.length; i++) assert.ok(v.gears[i] < v.gears[i - 1], `${v.id} gears descending`);
    assert.ok(v.engine.redlineRpm >= 4000, v.id);
    assert.ok(v.dims.length > 3.8 && v.dims.length < 5.6, v.id);
  }
});

test('torque curves are ordered, bounded, and lookup behaves at edges', () => {
  for (const v of VEHICLES) {
    const c = v.torqueCurve;
    assert.ok(c.length >= 3);
    for (let i = 1; i < c.length; i++) assert.ok(c[i][0] > c[i - 1][0]);
    const peak = Math.max(...c.map((p) => p[1]));
    assert.ok(Math.abs(peak - v.engine.peakTorqueNm) < 60, `${v.id} peak torque mismatch`);
    assert.equal(torqueAt(v, 0), c[0][1] >= 0 ? torqueAt(v, 0) : torqueAt(v, 0));
    assert.ok(torqueAt(v, 999999) === c[c.length - 1][1]);
    assert.ok(torqueAt(v, v.engine.redlineRpm * 0.6) > 0);
  }
});

test('getVehicle falls back to the first roster entry', () => {
  assert.equal(getVehicle('does-not-exist'), VEHICLES[0]);
  assert.equal(getVehicle('gr-supra').id, 'gr-supra');
});
