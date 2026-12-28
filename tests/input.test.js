import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_KEYMAP, KEYMAP_ACTIONS, InputState, isValidKeyCode, keyLabel,
  rebindPrimary, sanitizeKeymap,
} from '../src/input.js';
import { DEFAULT_SETTINGS, migrateSave } from '../src/save.js';

test('default keymap preserves every original keyboard binding', () => {
  assert.deepEqual(sanitizeKeymap(null), DEFAULT_KEYMAP);
  assert.deepEqual(sanitizeKeymap('junk'), DEFAULT_KEYMAP);
  assert.deepEqual(sanitizeKeymap([]), DEFAULT_KEYMAP);
  assert.deepEqual(DEFAULT_KEYMAP.throttle, ['KeyW', 'ArrowUp']);
  assert.deepEqual(DEFAULT_KEYMAP.brake, ['KeyS', 'ArrowDown']);
  assert.deepEqual(DEFAULT_KEYMAP.steerLeft, ['KeyA', 'ArrowLeft']);
  assert.deepEqual(DEFAULT_KEYMAP.steerRight, ['KeyD', 'ArrowRight']);
  assert.deepEqual(DEFAULT_KEYMAP.handbrake, ['Space']);
  const input = new InputState();
  input.keys.add('KeyW'); input.keys.add('ArrowLeft'); input.keys.add('Space');
  const snap = input.snapshot();
  assert.equal(snap.throttle, 1); assert.equal(snap.steer, -1); assert.equal(snap.handbrake, true);
});

test('sanitizeKeymap rejects malformed codes, dedupes, and caps each action at three', () => {
  const cleaned = sanitizeKeymap({
    throttle: ['KeyI', 'KeyI', 'KeyJ', 'KeyK', 'KeyL'],
    brake: ['KeyS', 'not-a-code', 42], steerLeft: ['KeyA'], steerRight: ['KeyD'], handbrake: ['Space'],
  });
  assert.deepEqual(cleaned.throttle, ['KeyI', 'KeyJ', 'KeyK']);
  assert.deepEqual(cleaned.brake, ['KeyS']);
  assert.equal(isValidKeyCode('KeyW'), true);
  assert.equal(isValidKeyCode('ArrowUp'), true);
  assert.equal(isValidKeyCode('F24'), true);
  assert.equal(isValidKeyCode('F25'), false);
  assert.equal(isValidKeyCode('Unidentified'), false);
  assert.deepEqual(sanitizeKeymap({ throttle: 'KeyI' }), DEFAULT_KEYMAP);
});

test('sanitizeKeymap resolves conflicts in first-action order without reusing codes', () => {
  const cleaned = sanitizeKeymap({
    throttle: ['KeyS', 'ArrowUp'], brake: ['KeyS', 'KeyB'],
    steerLeft: ['KeyA'], steerRight: ['KeyD'], handbrake: ['Space'],
  });
  assert.deepEqual(cleaned.throttle, ['KeyS', 'ArrowUp']);
  assert.deepEqual(cleaned.brake, ['KeyB']);
  const claimed = KEYMAP_ACTIONS.flatMap((action) => cleaned[action]);
  assert.equal(new Set(claimed).size, claimed.length);

  const exhaustedDefaults = sanitizeKeymap({
    throttle: ['KeyW', 'ArrowUp', 'KeyS'],
    brake: ['ArrowDown', 'KeyA', 'ArrowLeft'],
    steerLeft: ['KeyD', 'ArrowRight', 'Space'], steerRight: [], handbrake: [],
  });
  const fallbackClaims = KEYMAP_ACTIONS.flatMap((action) => exhaustedDefaults[action]);
  assert.ok(KEYMAP_ACTIONS.every((action) => exhaustedDefaults[action].length > 0));
  assert.equal(new Set(fallbackClaims).size, fallbackClaims.length,
    'fallback bindings never reintroduce a conflict');
});

test('rebindPrimary promotes a key and removes its conflict from other actions', () => {
  const rebound = rebindPrimary(DEFAULT_KEYMAP, 'brake', 'KeyW');
  assert.deepEqual(rebound.throttle, ['ArrowUp']);
  assert.deepEqual(rebound.brake, ['KeyW', 'KeyS', 'ArrowDown']);
  const claimed = KEYMAP_ACTIONS.flatMap((action) => rebound[action]);
  assert.equal(new Set(claimed).size, claimed.length);
  assert.deepEqual(rebindPrimary(DEFAULT_KEYMAP, 'brake', 'not-a-code'), DEFAULT_KEYMAP);
  assert.deepEqual(rebindPrimary(DEFAULT_KEYMAP, 'unknown', 'KeyW'), DEFAULT_KEYMAP);
  assert.equal(keyLabel('KeyW'), 'W');
  assert.equal(keyLabel('ArrowUp'), '↑');
  assert.equal(keyLabel('Space'), 'Space');
  assert.equal(keyLabel('not-a-code'), '—');
  const oneBinding = { ...DEFAULT_KEYMAP, handbrake: ['KeyH'] };
  const stolen = rebindPrimary(oneBinding, 'throttle', 'KeyH');
  assert.equal(stolen.throttle[0], 'KeyH');
  assert.deepEqual(stolen.handbrake, ['Space']);
  assert.deepEqual(sanitizeKeymap(stolen), stolen, 'rebind result survives save sanitization');
});

test('InputState snapshot honours custom primary/alternate bindings and clears stale keys', () => {
  const input = new InputState({
    throttle: ['KeyI'], brake: ['KeyB'], steerLeft: ['KeyJ'], steerRight: ['KeyL'], handbrake: ['KeyH'],
  });
  input.keys.add('KeyI'); input.keys.add('KeyJ'); input.keys.add('KeyH');
  let snap = input.snapshot();
  assert.equal(snap.throttle, 1); assert.equal(snap.steer, -1); assert.equal(snap.handbrake, true);
  input.keys.clear(); input.keys.add('KeyW');
  snap = input.snapshot();
  assert.equal(snap.throttle, 0, 'old default must not drive after remapping');
  input.setKeymap(DEFAULT_KEYMAP);
  assert.equal(input.keys.size, 0);
  input.keys.add('ArrowUp'); input.keys.add('ArrowRight'); input.keys.add('Space');
  snap = input.snapshot();
  assert.equal(snap.throttle, 1); assert.equal(snap.steer, 1); assert.equal(snap.handbrake, true);
});

test('touch and gamepad handbrake sources do not cancel one another', () => {
  const input = new InputState();
  input.touch.handbrake = 1; input.padHandbrake = true;
  input.touch.handbrake = 0;
  assert.equal(input.snapshot().handbrake, true);
  input.padHandbrake = false;
  assert.equal(input.snapshot().handbrake, false);
});

test('save migration preserves a valid keymap round-trip and sanitizes bad data', () => {
  const custom = rebindPrimary(DEFAULT_KEYMAP, 'throttle', 'KeyI');
  const migrated = migrateSave({ version: 2, keymap: custom });
  assert.deepEqual(migrated.keymap, custom);
  assert.deepEqual(migrateSave(migrated).keymap, custom);
  assert.deepEqual(migrateSave({ version: 2, keymap: { throttle: ['bad'] } }).keymap, DEFAULT_KEYMAP);
  assert.deepEqual(migrateSave(null).keymap, DEFAULT_KEYMAP);
  assert.notEqual(migrated.keymap, DEFAULT_SETTINGS.keymap);
  assert.notEqual(migrated.keymap.throttle, DEFAULT_SETTINGS.keymap.throttle);
});
