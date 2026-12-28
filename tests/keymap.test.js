import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_KEYMAP, KEYMAP_ACTIONS, sanitizeKeymap, rebindPrimary, keyLabel,
  isValidKeyCode, InputState,
} from '../src/input.js';
import { DEFAULT_SETTINGS, migrateSave, persistSave, loadSave } from '../src/save.js';

test('default keymap reproduces pre-remap behaviour', () => {
  const s = new InputState();
  s.keys.add('KeyW');
  assert.equal(s.snapshot().throttle, 1);
  s.keys.clear(); s.keys.add('ArrowUp');
  assert.equal(s.snapshot().throttle, 1);
  s.keys.clear(); s.keys.add('Space');
  assert.equal(s.snapshot().handbrake, true);
  assert.deepEqual(sanitizeKeymap(null), DEFAULT_KEYMAP);
});

test('isValidKeyCode accepts real codes, rejects garbage', () => {
  for (const ok of ['KeyW', 'ArrowUp', 'Space', 'Digit7', 'F5']) assert.ok(isValidKeyCode(ok), ok);
  for (const bad of ['', 'w', 'Key!', '😀', 'KeyWWW', 42, null, undefined]) assert.ok(!isValidKeyCode(bad), String(bad));
});

test('sanitizeKeymap: garbage → defaults; junk codes dropped', () => {
  assert.deepEqual(sanitizeKeymap(undefined), DEFAULT_KEYMAP);
  assert.deepEqual(sanitizeKeymap('nonsense'), DEFAULT_KEYMAP);
  assert.deepEqual(sanitizeKeymap({ throttle: ['NotAKey', 'KeyI'] }).throttle, ['KeyI']); // valid supplied bindings are retained
});

test('sanitizeKeymap: caps 3, dedupes, first-action-wins on conflicts', () => {
  const out = sanitizeKeymap({ throttle: ['KeyZ', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'] });
  assert.deepEqual(out.throttle, ['KeyZ', 'KeyX', 'KeyC']);
  // conflict: same code claimed by two actions → first-listed action keeps it
  const clash = sanitizeKeymap({ throttle: ['KeyI'], brake: ['KeyI'], steerLeft: ['KeyI'] });
  assert.deepEqual(clash.throttle, ['KeyI']);
  assert.ok(!clash.brake.includes('KeyI'));
  assert.ok(!clash.steerLeft.includes('KeyI'));
});

test('sanitizeKeymap: empty action falls back to its default codes', () => {
  const out = sanitizeKeymap({ throttle: [] });
  assert.deepEqual(out.throttle, DEFAULT_KEYMAP.throttle);
});

test('rebindPrimary moves the code from other actions into target', () => {
  const m = rebindPrimary(DEFAULT_KEYMAP, 'brake', 'KeyW');
  assert.equal(m.brake[0], 'KeyW');
  assert.ok(!m.throttle.includes('KeyW'));
  assert.deepEqual(rebindPrimary('brake', 'KeyW', DEFAULT_KEYMAP), m,
    'upstream action/code/map argument order remains compatible');
  const m2 = rebindPrimary(DEFAULT_KEYMAP, 'throttle', 'KeyQ');
  assert.equal(m2.throttle[0], 'KeyQ');
  assert.deepEqual(m2.throttle.slice(1), DEFAULT_KEYMAP.throttle);
});

test('rebindPrimary: invalid code or action is a safe no-op for the rest', () => {
  const m = rebindPrimary(DEFAULT_KEYMAP, 'throttle', 'NotAKey');
  assert.deepEqual(m, DEFAULT_KEYMAP);
  assert.deepEqual(rebindPrimary(DEFAULT_KEYMAP, 'nope', 'KeyI'), DEFAULT_KEYMAP);
});

test('keyLabel produces human labels', () => {
  assert.equal(keyLabel('KeyW'), 'W');
  assert.equal(keyLabel('Digit3'), '3');
  assert.equal(keyLabel('ArrowUp'), '↑');
  assert.equal(keyLabel('Space'), 'Space');
  assert.equal(keyLabel('SomeWeirdKey'), '—');
});

test('custom keymap is honored by snapshot + handbrake', () => {
  const s = new InputState();
  s.setKeymap(sanitizeKeymap({ throttle: ['KeyI'], handbrake: ['KeyH'] }));
  s.keys.add('KeyW'); // no longer bound
  assert.equal(s.snapshot().throttle, 0);
  s.keys.add('KeyI');
  assert.equal(s.snapshot().throttle, 1);
  s.keys.clear(); s.keys.add('KeyH');
  assert.equal(s.snapshot().handbrake, true);
});

test('save: keymap round-trips through migrate/load/persist', () => {
  const store = fakeStorage();
  const custom = rebindPrimary(DEFAULT_KEYMAP, 'throttle', 'KeyI');
  const saved = persistSave({ ...DEFAULT_SETTINGS, keymap: custom }, store);
  assert.ok(saved);
  const loaded = loadSave(store);
  assert.deepEqual(loaded.keymap.throttle[0], 'KeyI');
  const garbage = migrateSave({ version: 2, keymap: { throttle: [42, null, 'KeyJ'] } });
  assert.deepEqual(garbage.keymap.throttle, ['KeyJ']);
  const missing = migrateSave({ version: 2 });
  assert.deepEqual(missing.keymap, DEFAULT_KEYMAP);
});

function fakeStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}
