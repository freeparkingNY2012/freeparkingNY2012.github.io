import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SETTING_PRESETS, applyPreset, DEFAULT_SETTINGS, migrateSave, isVehicleUnlocked, unlockedVehicleIds, unlockRequirementText } from '../src/save.js';

test('applyPreset applies every shipped preset cleanly without mutating input', () => {
  const base = migrateSave({ ...DEFAULT_SETTINGS, vehicleId: 'muscle-v8', seed: 4242, volume: 0.3 });
  for (const [id, preset] of Object.entries(SETTING_PRESETS)) {
    const next = applyPreset(base, id);
    assert.equal(next.simProfile, preset.simProfile, `${id} simProfile`);
    assert.equal(next.quality, preset.quality, `${id} quality`);
    assert.equal(next.targetFps, preset.targetFps, `${id} targetFps`);
    assert.equal(next.weather, preset.weather, `${id} weather`);
    assert.equal(next.manualShift, preset.manualShift, `${id} manualShift`);
    assert.equal(next.trafficDensity, preset.trafficDensity, `${id} trafficDensity`);
    assert.deepEqual(next.assists, preset.assists, `${id} assists`);
    // Unrelated user preferences are preserved.
    assert.equal(next.vehicleId, 'muscle-v8');
    assert.equal(next.seed, 4242);
    assert.equal(next.volume, 0.3);
    assert.equal(next.label, undefined, 'UI label is not leaked into save');
  }
  assert.equal(base.quality, DEFAULT_SETTINGS.quality, 'input object untouched');
});

test('applyPreset safely ignores unknown or invalid preset ids', () => {
  const base = migrateSave({ quality: 'medium', weather: 'fog' });
  for (const bad of [null, undefined, '', 'ultra', 123]) {
    const out = applyPreset(base, bad);
    assert.equal(out.quality, 'medium');
    assert.equal(out.weather, 'fog');
  }
});

test('garage unlocks follow lifetime progress deterministically', () => {
  assert.deepEqual(unlockedVehicleIds(null), ['daily-awn', 'hot-hatch']);
  assert.equal(isVehicleUnlocked('muscle-rwd', { drives: 1 }), true);
  assert.equal(isVehicleUnlocked('patrol-suv', { distanceMi: 5 }), true);
  assert.equal(isVehicleUnlocked('patrol-suv', { topSpeedMph: 85 }), true);
  assert.equal(isVehicleUnlocked('supercar-rwd', { distanceMi: 14.9, topSpeedMph: 109 }), false);
  assert.equal(isVehicleUnlocked('supercar-rwd', { topSpeedMph: 110 }), true);
  assert.equal(isVehicleUnlocked('nonexistent', { distanceMi: 999 }), false);
  assert.match(unlockRequirementText('supercar-rwd'), /15 mi/);
});

test('save migration preserves midnight and rejects non-finite numeric settings', () => {
  const saved = migrateSave({ ...DEFAULT_SETTINGS, timeOfDay: 0, volume: 'bad', trafficDensity: Infinity });
  assert.equal(saved.timeOfDay, 0);
  assert.equal(saved.volume, DEFAULT_SETTINGS.volume);
  assert.equal(saved.trafficDensity, DEFAULT_SETTINGS.trafficDensity);
  const roundTrip = JSON.parse(JSON.stringify(saved));
  assert.equal(roundTrip.timeOfDay, 0);
  assert.ok(Number.isFinite(roundTrip.volume) && Number.isFinite(roundTrip.trafficDensity));
});
