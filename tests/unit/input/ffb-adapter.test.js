import test from 'node:test';
import assert from 'node:assert/strict';

import { detectFfbCapabilities, computeFfbOutput } from '../../../src/input/ffb-adapter.js';

test('detectFfbCapabilities honestly distinguishes rumble from true torque', () => {
  const rumbleOnly = detectFfbCapabilities({ hasWebHID: false, hasGamepadRumble: true });
  assert.equal(rumbleOnly.supportsTrueSteeringTorque, false);
  assert.equal(rumbleOnly.supportsRumbleOnly, true);
  assert.equal(rumbleOnly.mode, 'gamepad-rumble');

  const wheel = detectFfbCapabilities({ hasWebHID: true, hasGamepadRumble: false });
  assert.equal(wheel.supportsTrueSteeringTorque, true);
  assert.equal(wheel.mode, 'webhid-torque');
});

test('computeFfbOutput clamps torque to [-1, 1] and increases rumble off-road', () => {
  const asphalt = computeFfbOutput({ selfAligningTorqueNm: 50, maxTorqueNm: 20, surface: 'asphalt', speedMs: 25 });
  const gravel = computeFfbOutput({ selfAligningTorqueNm: 10, maxTorqueNm: 20, surface: 'gravel', speedMs: 25 });
  assert.equal(asphalt.torqueNorm, 1);
  assert.ok(gravel.rumble > asphalt.rumble);
});
