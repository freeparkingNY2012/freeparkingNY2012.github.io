import test from 'node:test';
import assert from 'node:assert/strict';
import { mapCockpitInstruments, gearLabel, clamp01 } from '../src/cockpit.js';
import { migrateSave, DEFAULT_SETTINGS } from '../src/save.js';

test('cockpit instruments: clamping, redline flag, gear labels, needle sweep', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.5), 1);
  assert.equal(clamp01(NaN), 0);
  assert.equal(gearLabel(-1), 'R');
  assert.equal(gearLabel(0), 'N');
  assert.equal(gearLabel(3), '3');

  const idle = mapCockpitInstruments({ speedMps: 0, rpm: 800, gear: 0, redlineRpm: 6500 });
  assert.equal(idle.gear, 'N');
  assert.equal(idle.speedFrac, 0);
  assert.equal(idle.redline, false);
  assert.equal(idle.brakeOn, false);

  const hot = mapCockpitInstruments({ speedMps: 90, rpm: 6400, gear: 5, redlineRpm: 6500, brake: 0.4 });
  assert.equal(hot.gear, '5');
  assert.equal(hot.speedFrac, 1); // clamped above 160 mph
  assert.equal(hot.redline, true);
  assert.equal(hot.brakeOn, true);
  assert.ok(hot.rpmNeedleRad > idle.rpmNeedleRad);
  assert.ok(hot.speedNeedleRad > idle.speedNeedleRad);
});

test('cockpit camera is preserved by save migration and invalid cameras fall back safely', () => {
  const saved = migrateSave({ ...DEFAULT_SETTINGS, camera: 'cockpit' });
  assert.equal(saved.camera, 'cockpit');
  assert.equal(migrateSave({ ...DEFAULT_SETTINGS, camera: 'not-a-camera' }).camera, 'chase');
});
