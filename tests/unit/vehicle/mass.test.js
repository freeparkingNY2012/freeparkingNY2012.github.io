import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GRAVITY_MS2,
  computeStaticAxleLoads,
  computeCgDistances,
  computeDynamicAxleLoads,
  computeLateralLoadTransfer,
} from '../../../src/vehicle/mass.js';

test('static axle loads match mass distribution and sum to total weight', () => {
  const res = computeStaticAxleLoads({ massKg: 1600, frontWeightRatio: 0.55 });
  assert.ok(Math.abs(res.totalWeightN - 1600 * GRAVITY_MS2) < 1e-6);
  assert.ok(Math.abs(res.frontLoadN - res.totalWeightN * 0.55) < 1e-6);
  assert.ok(Math.abs(res.rearLoadN - res.totalWeightN * 0.45) < 1e-6);
  assert.ok(Math.abs(res.frontLoadN + res.rearLoadN - res.totalWeightN) < 1e-6);
});

test('CG distances invert front weight ratio', () => {
  const cg = computeCgDistances({ wheelbaseM: 2.7, frontWeightRatio: 0.6 });
  assert.ok(Math.abs(cg.frontAxleToCgM + cg.rearAxleToCgM - 2.7) < 1e-9);
  assert.ok(cg.frontAxleToCgM < cg.rearAxleToCgM);
});

test('load transfer under acceleration shifts weight rearward; braking shifts forward', () => {
  const base = {
    massKg: 1700,
    frontWeightRatio: 0.52,
    wheelbaseM: 2.72,
    cgHeightM: 0.52,
  };
  const rest = computeDynamicAxleLoads({ ...base, longAccelMs2: 0 });
  const accel = computeDynamicAxleLoads({ ...base, longAccelMs2: 6.0 });
  const brake = computeDynamicAxleLoads({ ...base, longAccelMs2: -8.0 });

  assert.ok(accel.rearLoadN > rest.rearLoadN);
  assert.ok(accel.frontLoadN < rest.frontLoadN);
  assert.ok(brake.frontLoadN > rest.frontLoadN);
  assert.ok(brake.rearLoadN < rest.rearLoadN);
});

test('no negative or NaN loads under extreme or invalid inputs', () => {
  const res = computeDynamicAxleLoads({
    massKg: 1500,
    frontWeightRatio: 0.5,
    wheelbaseM: 2.5,
    cgHeightM: 0.5,
    longAccelMs2: 1000,
  });
  assert.ok(Number.isFinite(res.frontLoadN) && res.frontLoadN >= 0);
  assert.ok(Number.isFinite(res.rearLoadN) && res.rearLoadN >= 0);

  const bad = computeDynamicAxleLoads({
    massKg: NaN,
    frontWeightRatio: Infinity,
    wheelbaseM: 0,
    cgHeightM: -5,
    longAccelMs2: NaN,
  });
  assert.ok(Number.isFinite(bad.frontLoadN) && bad.frontLoadN >= 0);
  assert.ok(Number.isFinite(bad.rearLoadN) && bad.rearLoadN >= 0);
});

test('lateral load transfer scales linearly with lateral acceleration', () => {
  const t1 = computeLateralLoadTransfer({ massKg: 1600, trackWidthM: 1.6, cgHeightM: 0.5, latAccelMs2: 4 });
  const t2 = computeLateralLoadTransfer({ massKg: 1600, trackWidthM: 1.6, cgHeightM: 0.5, latAccelMs2: 8 });
  assert.ok(Math.abs(t2 - 2 * t1) < 1e-6);
});
