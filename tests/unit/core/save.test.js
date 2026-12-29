import test from 'node:test';
import assert from 'node:assert/strict';

import { SaveManager } from '../../../src/core/save.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('SaveManager persists and reloads versioned data', () => {
  const sm = new SaveManager({ storage: memoryStorage() });
  sm.save({ selectedVehicleId: 'muscle-69', worldSeed: 42, settings: { volume: 0.8 } });
  const loaded = sm.load();
  assert.equal(loaded.selectedVehicleId, 'muscle-69');
  assert.equal(loaded.worldSeed, 42);
  assert.equal(loaded.settings.volume, 0.8);
  assert.equal(loaded.schemaVersion, 1);
});

test('SaveManager migrates legacy data forward safely', () => {
  const sm = new SaveManager({ storage: memoryStorage({ 'drive-america.save': JSON.stringify({ worldSeed: 7 }) }) });
  const loaded = sm.load();
  assert.equal(loaded.worldSeed, 7);
  assert.equal(loaded.schemaVersion, 1);
  assert.ok(loaded.settings && loaded.inputProfiles); // defaults filled
});

test('SaveManager degrades gracefully when storage is unavailable', () => {
  const sm = new SaveManager({ storage: null });
  const saved = sm.save({ progress: { miles: 12 } });
  const loaded = sm.load();
  assert.equal(saved.progress.miles, 12);
  assert.equal(loaded.schemaVersion, 1);
});
