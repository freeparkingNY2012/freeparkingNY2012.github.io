import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  POLICE_PHASES, POLICE_OUTCOMES, createPoliceInteraction, sanitizePoliceProgress,
  startPolicePursuit, updatePoliceInteraction, policeOutcomeMessage,
} from '../src/policeOutcomes.js';
import { migrateSave, DEFAULT_SETTINGS } from '../src/save.js';

const closeSlow = { close: true, slow: true, pursuitRequested: true };
function advance(state, input) { return updatePoliceInteraction(state, input).state; }
function pursue(state) {
  const result = startPolicePursuit(state);
  assert.equal(result.events[0]?.type, 'pursuit');
  return result.state;
}

test('police progress sanitizes garbage and survives save migration', () => {
  assert.deepEqual(sanitizePoliceProgress(null), { warnings: 0, tickets: 0, outcomes: 0, lastOutcome: null });
  assert.deepEqual(sanitizePoliceProgress({ warnings: -2, tickets: 1.9, outcomes: NaN, lastOutcome: 'ticket' }),
    { warnings: 0, tickets: 1, outcomes: 0, lastOutcome: 'ticket' });
  const saved = migrateSave({ version: 2, police: { warnings: 2, tickets: 1, outcomes: 3, lastOutcome: 'ticket' } });
  assert.deepEqual(saved.police, { warnings: 2, tickets: 1, outcomes: 3, lastOutcome: 'ticket' });
  assert.deepEqual(migrateSave(null).police, DEFAULT_SETTINGS.police);
  assert.deepEqual(migrateSave({ version: 2, police: 'junk' }).police, DEFAULT_SETTINGS.police);
});

test('a close slow stop produces one warning and cannot duplicate it', () => {
  let state = pursue(createPoliceInteraction());
  let result = updatePoliceInteraction(state, closeSlow);
  state = result.state;
  assert.equal(state.phase, POLICE_PHASES.STOPPED);
  assert.equal(result.events[0].type, 'stopped');
  result = updatePoliceInteraction(state, { ...closeSlow, dt: 1.6 });
  state = result.state;
  assert.equal(state.phase, POLICE_PHASES.OUTCOME);
  assert.equal(state.outcome, POLICE_OUTCOMES.WARNING);
  assert.equal(state.warnings, 1);
  assert.equal(state.tickets, 0);
  assert.equal(state.outcomes, 1);
  assert.equal(result.events.filter(e => e.type === 'outcome').length, 1);
  assert.match(policeOutcomeMessage(state), /WARNING/);
  result = updatePoliceInteraction(state, { ...closeSlow, dt: 20 });
  assert.equal(result.state.outcomes, 1, 'same stop does not issue another outcome');
  assert.equal(result.events.length, 0);
});

test('driving off enters cooldown and a later pursuit can produce a ticket', () => {
  let state = pursue(createPoliceInteraction());
  state = advance(state, closeSlow);
  state = advance(state, { ...closeSlow, dt: 1.6 });
  assert.equal(state.outcome, 'warning');
  let result = updatePoliceInteraction(state, { close: true, slow: false, drivingOff: true, dt: 0.1 });
  state = result.state;
  assert.equal(state.phase, POLICE_PHASES.COOLDOWN);
  assert.equal(state.cooldownRemaining, 8);
  assert.equal(result.events[0].type, 'driveOff');
  assert.equal(policeOutcomeMessage(state), '');
  state = advance(state, { dt: 7.9 });
  assert.equal(state.phase, POLICE_PHASES.COOLDOWN);
  state = advance(state, { dt: 0.1 });
  assert.equal(state.phase, POLICE_PHASES.IDLE);
  state = pursue(state);
  state = advance(state, closeSlow);
  state = advance(state, { ...closeSlow, dt: 1.6 });
  assert.equal(state.outcome, 'ticket');
  assert.equal(state.warnings, 1);
  assert.equal(state.tickets, 1);
  assert.equal(state.outcomes, 2);
  assert.match(policeOutcomeMessage(state), /TICKET/);
});

test('cancelling a stop does not issue an outcome; escaping ends pursuit safely', () => {
  let state = pursue(createPoliceInteraction());
  state = advance(state, closeSlow);
  let result = updatePoliceInteraction(state, { close: false, slow: false, drivingOff: true, dt: 0.2 });
  state = result.state;
  assert.equal(state.phase, POLICE_PHASES.PURSUE);
  assert.equal(state.outcomes, 0);
  assert.equal(result.events[0].type, 'stopCancelled');
  state = advance(state, closeSlow);
  state = advance(state, { ...closeSlow, dt: 1.6 });
  assert.equal(state.outcomes, 1);
  result = updatePoliceInteraction(state, { close: true, slow: true, escaped: true, dt: 0.1 });
  assert.equal(result.state.phase, POLICE_PHASES.COOLDOWN);
  assert.equal(result.state.outcomes, 1);
  assert.equal(result.events[0].type, 'escaped');
});

test('cooldown rejects immediate re-pursuit and malformed dt is harmless', () => {
  const state = { ...createPoliceInteraction(), phase: POLICE_PHASES.COOLDOWN, cooldownRemaining: 2 };
  const result = startPolicePursuit(state);
  assert.deepEqual(result.events, []);
  const ticked = updatePoliceInteraction(state, { dt: NaN });
  assert.equal(ticked.state.cooldownRemaining, 2);
  const expired = updatePoliceInteraction(state, { dt: 2 });
  assert.equal(expired.state.phase, POLICE_PHASES.IDLE);
  const restarted = updatePoliceInteraction(expired.state, { pursuitRequested: true });
  assert.equal(restarted.state.phase, POLICE_PHASES.PURSUE);
  assert.equal(restarted.events[0].type, 'pursuit');
});

test('shipped police loop wires the pure transitions and persistent counters', () => {
  const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(source, /startPolicePursuit\(policeInteraction\)/);
  assert.match(source, /updatePoliceInteraction\(policeInteraction/);
  assert.match(source, /settings\.police = sanitizePoliceProgress/);
  assert.match(source, /policeOutcomeMessage\(policeInteraction\)/);
  assert.doesNotMatch(source, /bustTimer/);
});
