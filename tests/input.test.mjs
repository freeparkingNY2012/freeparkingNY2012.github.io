import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputState, classifyGamepadId, sanitizeWheelProfile, mapWheelDevice, DEFAULT_WHEEL_PROFILE, DEFAULT_KEY_BINDINGS, sanitizeKeyBindings, normalizeDeviceId, sanitizeDeviceProfiles, saveDeviceProfile, getDeviceProfile, MAX_DEVICE_PROFILES } from '../src/input.js';
import { migrateSave, DEFAULT_SETTINGS } from '../src/save.js';

const btn = (value = 0) => ({ value, pressed: value > 0.3 });
function fakePad({ id = 'G29 Driving Force Racing Wheel', axes = [0, 0, 0], buttons = Array.from({ length: 8 }, () => btn(0)) } = {}) {
  return { id, connected: true, axes, buttons };
}

test('classifyGamepadId: wheels detected, standard pads and junk rejected', () => {
  assert.equal(classifyGamepadId('G29 Driving Force Racing Wheel'), true);
  assert.equal(classifyGamepadId('Thrustmaster T300RS Racing Wheel'), true);
  assert.equal(classifyGamepadId('Fanatec CSL DD'), true);
  assert.equal(classifyGamepadId('Xbox 360 Controller'), false);
  assert.equal(classifyGamepadId('Wireless Controller'), false);
  assert.equal(classifyGamepadId(''), false);
  assert.equal(classifyGamepadId(undefined), false);
  assert.equal(classifyGamepadId(null), false);
  assert.equal(classifyGamepadId(42), false);
});

test('sanitizeWheelProfile clamps indices and booleans to the safe shape', () => {
  const p = sanitizeWheelProfile({ steerAxis: 99, throttleButton: -5, brakeInvert: 'yes', shiftUpButton: 3.7, handbrakeButton: 2 });
  assert.equal(p.steerAxis, DEFAULT_WHEEL_PROFILE.steerAxis);
  assert.equal(p.throttleButton, DEFAULT_WHEEL_PROFILE.throttleButton);
  assert.equal(p.brakeInvert, false);
  assert.equal(p.shiftUpButton, DEFAULT_WHEEL_PROFILE.shiftUpButton);
  assert.equal(p.handbrakeButton, 2);
  assert.deepEqual(sanitizeWheelProfile(null), DEFAULT_WHEEL_PROFILE);
});

test('mapWheelDevice: button pedals, steer calibration, shift/handbrake levels', () => {
  const pad = fakePad({ axes: [0.5, 0, 0] });
  pad.buttons[7] = btn(0.8); // throttle (default profile)
  pad.buttons[6] = btn(0.2); // brake
  pad.buttons[5] = btn(1);   // shift up
  pad.buttons[0] = btn(1);   // handbrake
  const m = mapWheelDevice(pad, null, null);
  assert.equal(m.isWheel, true);
  assert.ok(Math.abs(m.throttle - 0.8) < 1e-9);
  assert.ok(Math.abs(m.brake - 0.2) < 1e-9);
  assert.equal(m.shiftUp, true);
  assert.equal(m.shiftDown, false);
  assert.equal(m.handbrake, true);
  assert.ok(m.steer > 0 && m.steer < 0.5, 'default steer dead-zone softens raw 0.5');
});

test('mapWheelDevice: axis pedals (-1 rest .. +1 pressed), invert flips, values bounded', () => {
  const profile = { ...DEFAULT_WHEEL_PROFILE, throttleAxis: 2, brakeAxis: 3, throttleInvert: true, steerInvert: true };
  const pad = fakePad({ axes: [-0.6, 0, -1, 1] }); // steer raw, throttle axis (inverted), brake axis pressed
  const m = mapWheelDevice(pad, profile, null);
  assert.ok(m.steer > 0, 'steerInvert flips negative raw to positive steer');
  assert.ok(Math.abs(m.throttle - 1) < 1e-9, 'inverted axis at -1 counts fully pressed');
  assert.ok(Math.abs(m.brake - 1) < 1e-9);
  const wild = mapWheelDevice(fakePad({ axes: [99, 0, 99] }), { ...DEFAULT_WHEEL_PROFILE, throttleAxis: 2 }, null);
  assert.ok(wild.steer >= -1 && wild.steer <= 1);
  assert.ok(wild.throttle >= 0 && wild.throttle <= 1);
  assert.deepEqual(mapWheelDevice(null, null, null), { steer: 0, throttle: 0, brake: 0, handbrake: false, shiftUp: false, shiftDown: false, isWheel: false });
});

test('mapWheelDevice reuses pedal calibration (dead-zone eats small pedal travel)', () => {
  const pad = fakePad({});
  pad.buttons[7] = btn(0.1);
  const cal = { steerDeadzone: 0.14, steerExpo: 1, pedalDeadzone: 0.2, pedalExpo: 1 };
  assert.equal(mapWheelDevice(pad, null, cal).throttle, 0);
  pad.buttons[7] = btn(0.6);
  const v = mapWheelDevice(pad, null, cal).throttle;
  assert.ok(Math.abs(v - 0.5) < 1e-9, `rescaled pedal ${v} ~ 0.5`);
});

test('InputState: wheel pad wins over standard pad, edges fire once, snapshot not double-calibrated', () => {
  const standard = fakePad({ id: 'Xbox 360 Controller', axes: [0.9, 0, 0] });
  const wheel = fakePad({ axes: [0, 0, 0] });
  wheel.buttons[7] = btn(0.5);
  wheel.buttons[5] = btn(1);
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [standard, wheel] }, configurable: true });
  try {
    const input = new InputState();
    input.pollGamepad();
    assert.equal(input.wheelActive, true);
    const snap = input.snapshot();
    assert.ok(Math.abs(snap.throttle - 0.5) < 1e-9, 'wheel throttle flows through snapshot');
    assert.equal(snap.shiftUp, true);
    input.pollGamepad();
    assert.equal(input.snapshot().shiftUp, false, 'held shifter does not retrigger');
    // Standard pad only: exact legacy path, no wheel flag.
    Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [standard] }, configurable: true });
    const input2 = new InputState();
    input2.pollGamepad();
    assert.equal(input2.wheelActive, false);
  } finally {
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
    else delete globalThis.navigator;
  }
});

test('save migration carries a sanitised wheelProfile with safe defaults', () => {
  const migrated = migrateSave({ wheelProfile: { steerAxis: 2, steerInvert: true, throttleButton: 99 } });
  assert.equal(migrated.wheelProfile.steerAxis, 2);
  assert.equal(migrated.wheelProfile.steerInvert, true);
  assert.equal(migrated.wheelProfile.throttleButton, DEFAULT_WHEEL_PROFILE.throttleButton);
  assert.deepEqual(migrateSave(null).wheelProfile, DEFAULT_SETTINGS.wheelProfile);
});

test('sanitizeKeyBindings: defaults identity, allow-list rejection, duplicate resolution', () => {
  assert.deepEqual(sanitizeKeyBindings(null), DEFAULT_KEY_BINDINGS);
  assert.deepEqual(sanitizeKeyBindings('junk'), DEFAULT_KEY_BINDINGS);
  const bad = sanitizeKeyBindings({ throttle: 'Escape', brake: 'KeyI', left: 'KeyI', right: 'NotAKey' });
  assert.equal(bad.throttle, DEFAULT_KEY_BINDINGS.throttle, 'disallowed key falls back to default');
  assert.equal(bad.brake, 'KeyI');
  assert.equal(bad.left, DEFAULT_KEY_BINDINGS.left, 'duplicate falls back to default');
  assert.equal(bad.right, DEFAULT_KEY_BINDINGS.right);
  assert.equal(new Set(Object.values(bad)).size, 6, 'all 6 actions remain distinct');
});

test('InputState: remapped driving keys flow through snapshot and preserve arrow alternates', () => {
  const input = new InputState();
  input.setKeyBindings({ throttle: 'KeyI', brake: 'KeyK', left: 'KeyJ', right: 'KeyL', handbrake: 'KeyH', reverse: 'KeyB' });
  input.keys.add('KeyI');
  input.keys.add('KeyJ');
  input.keys.add('KeyH');
  input.keys.add('KeyB');
  let snap = input.snapshot();
  assert.equal(snap.throttle, 1);
  assert.equal(snap.steer, -1);
  assert.equal(snap.handbrake, true);
  assert.equal(snap.reverse, true);
  // Default KeyW no longer triggers throttle after remap.
  input.keys.clear();
  input.keys.add('KeyW');
  assert.equal(input.snapshot().throttle, 0);
  // Arrow alternates stay active.
  input.keys.add('ArrowUp');
  assert.equal(input.snapshot().throttle, 1);
});

test('save migration carries sanitised keyBindings with safe defaults', () => {
  const migrated = migrateSave({ keyBindings: { throttle: 'KeyI', brake: 'KeyI', left: 'Invalid' } });
  assert.equal(migrated.keyBindings.throttle, 'KeyI');
  assert.equal(migrated.keyBindings.brake, DEFAULT_KEY_BINDINGS.brake);
  assert.equal(migrated.keyBindings.left, DEFAULT_KEY_BINDINGS.left);
  assert.deepEqual(migrateSave(null).keyBindings, DEFAULT_KEY_BINDINGS);
});

test('per-device profiles: normalize, sanitize, cap, round-trip, and migrate', () => {
  assert.equal(normalizeDeviceId('  G29   Driving Force  '), 'g29 driving force');
  assert.equal(normalizeDeviceId(null), '');
  assert.deepEqual(sanitizeDeviceProfiles(null), {});
  let profiles = {};
  for (let i = 0; i < MAX_DEVICE_PROFILES + 3; i++) {
    profiles = saveDeviceProfile(profiles, `Device ${i}`, { calibration: { steerDeadzone: 0.2 }, wheelProfile: { steerInvert: i % 2 === 0 } });
  }
  assert.equal(Object.keys(profiles).length, MAX_DEVICE_PROFILES);
  const got = getDeviceProfile(profiles, 'DEVICE 10');
  assert.ok(got);
  assert.equal(got.calibration.steerDeadzone, 0.2);
  assert.equal(got.wheelProfile.steerInvert, true);
  assert.equal(getDeviceProfile(profiles, 'device 0'), null, 'oldest trimmed past cap');
  const migrated = migrateSave({ deviceProfiles: { ' My Pad ': { calibration: { steerExpo: 1.5 } } } });
  assert.equal(migrated.deviceProfiles['my pad'].calibration.steerExpo, 1.5);
});

test('InputState applies and updates the normalized active device profile', () => {
  const pad = fakePad({ id: 'Xbox 360 Controller', axes: [0.5, 0, 0] });
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
  try {
    const input = new InputState();
    input.setDeviceProfiles(saveDeviceProfile({}, 'XBOX 360 CONTROLLER', {
      calibration: { steerDeadzone: 0, steerExpo: 1 },
    }));
    input.pollGamepad();
    assert.equal(input.activeDeviceId, 'xbox 360 controller');
    assert.ok(Math.abs(input.snapshot().steer - 0.5) < 1e-9, 'saved zero dead-zone replaces global calibration');
    const updated = input.saveActiveDeviceProfile({ steerDeadzone: 0.2, steerExpo: 1 }, input.activeWheelProfile);
    assert.equal(updated['xbox 360 controller'].calibration.steerDeadzone, 0.2);
  } finally {
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
    else delete globalThis.navigator;
  }
});
