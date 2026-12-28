// Tests for src/traffic/pursuit.js (task 5.2.2.1). Requirements: WRL-0048, WRL-0049.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createPursuitState, stepPursuit, updateSpeedingAccumulator, shouldEngagePursuit,
  limitFor, PURSUIT_DEFAULTS, PURSUIT_STATES,
} from '../../../src/traffic/pursuit.js';

const dt = 1 / 60;
const run = (state, input, seconds) => {
  for (let t = 0; t < seconds; t += dt) stepPursuit(state, input, dt);
};

test('shipped v1 constants are encoded and districts resolve limits', () => {
  assert.equal(PURSUIT_DEFAULTS.urbanLimit, 13.5);
  assert.equal(PURSUIT_DEFAULTS.otherLimit, 29);
  assert.equal(limitFor('city'), 13.5);
  assert.equal(limitFor('suburban'), 13.5);
  assert.equal(limitFor('smalltown'), 13.5);
  assert.equal(limitFor('desert'), 29);
  assert.equal(limitFor('rural'), Infinity); // exempted in v1
  assert.deepEqual(PURSUIT_STATES, ['inactive', 'alerted', 'pursuit', 'busted', 'escaped']);
});

test('acceptance 1: violations detected from player behaviour (speeding accumulates, clean driving decays)', () => {
  const s = createPursuitState();
  const acc1 = updateSpeedingAccumulator(s, 20, 'city', dt);
  assert.equal(acc1.over, true);
  assert.ok(acc1.speeding > 0);
  for (let i = 0; i < 300; i++) updateSpeedingAccumulator(s, 5, 'city', dt); // clean driving
  assert.equal(s.speeding, 0, 'clean driving resets the accumulator');
  assert.equal(shouldEngagePursuit(s), false);
});

test('sustained over-limit driving engages the alert path; rural never does', () => {
  const s = createPursuitState();
  run(s, { playerSpeed: 20, district: 'desert', policeDistance: 999 }, 1.0); // 1s over 13.5? no — desert limit 29
  assert.equal(s.stage, 'inactive');
  const s2 = createPursuitState();
  run(s2, { playerSpeed: 20, district: 'city', policeDistance: 999 }, 2.3); // city limit 13.5 → engaged
  assert.equal(s2.stage, 'pursuit');
  assert.equal(s2.reason, 'interceptor engaged');
  const s3 = createPursuitState();
  run(s3, { playerSpeed: 200, district: 'rural' }, 10);
  assert.equal(s3.stage, 'inactive');
});

test('acceptance 2: pursuit follows and terminates on defined conditions (bust and escape)', () => {
  // Bust: caught close while slow.
  const bust = createPursuitState();
  bust.stage = 'pursuit';
  for (let t = 0; t < 2.0; t += dt) stepPursuit(bust, { playerSpeed: 1.0, district: 'city', policeDistance: 5 }, dt);
  assert.equal(bust.stage, 'busted');
  assert.match(bust.reason, /caught/);
  // Cooldown latched at 6s on the frame of the bust and decays in 'busted'.
  assert.ok(bust.cooldown > 0 && bust.cooldown <= PURSUIT_DEFAULTS.cooldownSec);
  // Bust hold decays if the condition lapses.
  const partial = createPursuitState();
  partial.stage = 'pursuit';
  for (let t = 0; t < 0.8; t += dt) stepPursuit(partial, { playerSpeed: 1.0, district: 'city', policeDistance: 5 }, dt);
  for (let t = 0; t < 1.0; t += dt) stepPursuit(partial, { playerSpeed: 20, district: 'city', policeDistance: 40 }, dt);
  assert.equal(partial.stage, 'pursuit', 'lapsed bust condition decays instead of latching');
  // Escape: police fall far behind long enough.
  const esc = createPursuitState();
  esc.stage = 'pursuit';
  for (let t = 0; t < 8.2; t += dt) stepPursuit(esc, { playerSpeed: 30, district: 'desert', policeDistance: 300 }, dt);
  assert.equal(esc.stage, 'escaped');
  assert.match(esc.reason, /lost pursuit/);
  // Escape requires the full hold — a single dip does not terminate.
  const dip = createPursuitState();
  dip.stage = 'pursuit';
  for (let t = 0; t < 7.5; t += dt) stepPursuit(dip, { playerSpeed: 30, district: 'desert', policeDistance: 300 }, dt);
  stepPursuit(dip, { playerSpeed: 30, district: 'desert', policeDistance: 10 }, dt); // one-frame dip resets
  for (let t = 0; t < 3; t += dt) stepPursuit(dip, { playerSpeed: 30, district: 'desert', policeDistance: 300 }, dt);
  assert.equal(dip.stage, 'pursuit');
});

test('acceptance 3: state machine is stable — busted/escaped reset after cooldown, no oscillation', () => {
  const s = createPursuitState();
  s.stage = 'busted';
  s.cooldown = 0.05;
  stepPursuit(s, { playerSpeed: 0, district: 'city', policeDistance: 4 }, 0.1);
  assert.equal(s.stage, 'inactive');
  assert.equal(s.speeding, 0);
  // Oscillating around the limit without sustained speeding never alerts.
  const wobble = createPursuitState();
  for (let i = 0; i < 60 * 30; i++) {
    const speed = i % 120 < 40 ? 14.0 : 13.0; // 0.7s over, 1.3s under — never 2.2s sustained
    stepPursuit(wobble, { playerSpeed: speed, district: 'city', policeDistance: 999 }, dt);
  }
  assert.equal(wobble.stage, 'inactive');
  // Unknown stage throws rather than silently corrupting.
  assert.throws(() => stepPursuit({ stage: 'bogus', speeding: 0 }, { playerSpeed: 0, district: 'city' }, dt), RangeError);
  // Missing reading in pursuit holds state (no spurious transition).
  const hold = createPursuitState();
  hold.stage = 'pursuit';
  const before = hold.bustHold;
  stepPursuit(hold, { playerSpeed: 1.0, district: 'city' }, dt);
  assert.equal(hold.stage, 'pursuit');
  assert.equal(hold.bustHold, before);
});

test('full lifecycle: clean drive → speeding → pursuit → bust → cooldown → inactive', () => {
  const s = createPursuitState();
  run(s, { playerSpeed: 5, district: 'city', policeDistance: 500 }, 1);
  assert.equal(s.stage, 'inactive');
  run(s, { playerSpeed: 20, district: 'city', policeDistance: 500 }, 2.3);
  assert.equal(s.stage, 'pursuit');
  run(s, { playerSpeed: 11, district: 'city', policeDistance: 200 }, 2);
  assert.equal(s.stage, 'pursuit'); // not close + not slow enough
  run(s, { playerSpeed: 1.0, district: 'city', policeDistance: 6 }, 1.7);
  assert.equal(s.stage, 'busted');
  run(s, { playerSpeed: 5, district: 'city', policeDistance: 50 }, PURSUIT_DEFAULTS.cooldownSec + 0.1);
  assert.equal(s.stage, 'inactive');
});

test('input validation', () => {
  assert.throws(() => stepPursuit(null, { playerSpeed: 1, district: 'city' }, dt), TypeError);
  assert.throws(() => stepPursuit(createPursuitState(), { district: 'city' }, dt), TypeError);
  assert.throws(() => stepPursuit(createPursuitState(), { playerSpeed: 1, district: 'city' }, -1), TypeError);
  assert.throws(() => updateSpeedingAccumulator(createPursuitState(), 1, 'city', NaN), TypeError);
});
