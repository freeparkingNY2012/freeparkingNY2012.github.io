import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, migrateSave, SaveStore, SAVE_VERSION } from '../src/js/save.js';

test('default save has the current version and complete sections', () => {
  const s = defaultSave();
  assert.equal(s.version, SAVE_VERSION);
  assert.ok(s.settings && s.input && s.world && s.progress);
  assert.ok(s.input.bindings.throttle);
});

test('migrateSave falls back to defaults for garbage input', () => {
  for (const bad of [null, undefined, 42, 'nope', [1, 2]]) {
    const s = migrateSave(bad);
    assert.equal(s.version, SAVE_VERSION);
    assert.ok(s.settings);
  }
});

test('migrateSave merges partial saves over defaults', () => {
  const s = migrateSave({ version: SAVE_VERSION, settings: { volume: 0.25, assists: { abs: false } } });
  assert.equal(s.settings.volume, 0.25);
  assert.equal(s.settings.assists.abs, false);
  assert.equal(s.settings.assists.tc, true, 'unspecified assist keeps default');
  assert.equal(s.settings.quality, 'high', 'unspecified fields keep defaults');
});

test('SaveStore round-trips through memory storage', () => {
  const store = new SaveStore(null);
  store.load();
  store.data.settings.volume = 0.42;
  store.data.vehicleId = 'gr-supra';
  store.save();
  const store2 = new SaveStore(null);
  store2.memory = store.memory;
  store2.load();
  assert.equal(store2.data.settings.volume, 0.42);
  assert.equal(store2.data.vehicleId, 'gr-supra');
});

test('corrupt stored JSON falls back to defaults instead of crashing', () => {
  const fake = { getItem: () => '{not json!!', setItem: () => {}, removeItem: () => {} };
  const store = new SaveStore(fake);
  const d = store.load();
  assert.equal(d.version, SAVE_VERSION);
  assert.equal(d.settings.volume, 0.7);
});
