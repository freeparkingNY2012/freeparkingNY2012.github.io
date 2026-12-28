/**
 * Law-enforcement interaction and pursuit (task 5.2.2.1, WRL-0048/0049).
 *
 * DOM-free policy for the pursuit state machine — the game loop decides
 * movement/rendering; this module decides WHEN the stages change and WHY.
 * No radio/UI systems (explicit non-goal). Numbers encode the shipped v1
 * constants (13.5 m/s urban / 29 m/s other, 2.2 s sustain, 8 m bust
 * distance, 1.6 s bust hold) with new, explicit termination conditions:
 *
 *   inactive --(sustained speeding)--> alerted
 *   alerted  --(caller engages pursuit)--> pursuit
 *   pursuit  --(close + player slow for bustHoldSec)--> busted
 *   pursuit  --(police fall behind escapeDistance for escapeHoldSec)--> escaped
 *   busted|escaped --(cooldownSec)--> inactive
 *
 * Hysteresis rules keep the machine stable: holds reset when the
 * condition lapses; escaped/busted need a full cooldown before the next
 * pursuit can engage, and sub-threshold oscillation never reaches
 * 'alerted'.
 */
'use strict';

export const PURSUIT_STATES = Object.freeze(['inactive', 'alerted', 'pursuit', 'busted', 'escaped']);

export const PURSUIT_DEFAULTS = Object.freeze({
  urbanLimit: 13.5,     // m/s, city/suburban/smalltown
  otherLimit: 29,       // m/s, everything else
  ruralExempt: true,    // shipped v1 behaviour: rural driving never speeding
  sustainSec: 2.2,      // sustained seconds over the limit before police engage
  alertDecayRate: 0.7 / 1, // per-second decay of the accumulation when clean (v1: -0.7/s)
  bustDistance: 8,      // m
  bustSpeed: 2.2,       // m/s — player must be nearly stationary
  bustHoldSec: 1.6,
  escapeDistance: 250,  // m — police this far behind ⇒ pursuit lost
  escapeHoldSec: 8,     // s
  cooldownSec: 6,       // s in busted/escaped before reset
});

export function limitFor(district, opts = {}) {
  const o = { ...PURSUIT_DEFAULTS, ...opts };
  if (o.ruralExempt && district === 'rural') return Infinity;
  return (district === 'city' || district === 'suburban' || district === 'smalltown')
    ? o.urbanLimit
    : o.otherLimit;
}

export function createPursuitState() {
  return {
    stage: 'inactive',
    speeding: 0,      // accumulated seconds over the limit
    bustHold: 0,      // accumulated seconds satisfy the bust condition
    escapeHold: 0,    // accumulated seconds satisfy the escape condition
    cooldown: 0,      // seconds remaining in busted/escaped
    reason: null,     // last transition cause (for HUD/logs)
  };
}

/**
 * Advance detection accumulation. Pure; returns { over, limit, speeding }.
 * Caller uses `shouldEngagePursuit` (or reads state.speeding) to alert.
 */
export function updateSpeedingAccumulator(state, playerSpeed, district, dt, opts = {}) {
  const o = { ...PURSUIT_DEFAULTS, ...opts };
  if (!state || !Number.isFinite(playerSpeed) || !Number.isFinite(dt) || dt < 0) {
    throw new TypeError('updateSpeedingAccumulator: finite speed/dt and state required');
  }
  const limit = limitFor(district, o);
  const over = Math.abs(playerSpeed) > limit;
  if (over) state.speeding = Math.min(o.sustainSec * 4, state.speeding + dt);
  else state.speeding = Math.max(0, state.speeding - 0.7 * dt);
  return { over, limit, speeding: state.speeding };
}

export function shouldEngagePursuit(state, opts = {}) {
  const o = { ...PURSUIT_DEFAULTS, ...opts };
  return state.stage === 'inactive' && state.speeding >= o.sustainSec;
}

/**
 * Advance the interaction state machine by one tick.
 * input: { playerSpeed, district, policeDistance? } — policeDistance is the
 * separation police↔player in metres; required only in the pursuit stage.
 * Returns the state (mutated) for convenience.
 */
export function stepPursuit(state, input, dt, opts = {}) {
  const o = { ...PURSUIT_DEFAULTS, ...opts };
  if (!state || !input || !Number.isFinite(dt) || dt < 0) {
    throw new TypeError('stepPursuit: state, input and finite dt required');
  }
  const { playerSpeed, district, policeDistance } = input;
  if (!Number.isFinite(playerSpeed)) throw new TypeError('stepPursuit: finite playerSpeed required');

  const acc = updateSpeedingAccumulator(state, playerSpeed, district, dt, o);

  switch (state.stage) {
    case 'inactive': {
      if (state.speeding >= o.sustainSec) {
        state.stage = 'alerted';
        state.reason = `speeding ${acc.speeding.toFixed(1)}s over ${acc.limit} m/s`;
        // Alerting is instant-to-engagement in v1: the caller spawns the
        // interceptor now; the next step transitions to 'pursuit'.
      }
      return state;
    }
    case 'alerted': {
      // v1: alert and pursuit begin together (police spawn == engagement).
      state.stage = 'pursuit';
      state.reason = 'interceptor engaged';
      return state;
    }
    case 'pursuit': {
      if (!Number.isFinite(policeDistance)) return state; // caller has no reading yet; hold state
      const bustCondition = policeDistance < o.bustDistance && Math.abs(playerSpeed) < o.bustSpeed;
      const escapeCondition = policeDistance > o.escapeDistance;
      if (bustCondition) state.bustHold = Math.min(o.bustHoldSec, state.bustHold + dt);
      else state.bustHold = Math.max(0, state.bustHold - dt * 0.5); // v1 decay 0.5/s
      if (escapeCondition) state.escapeHold += dt;
      else state.escapeHold = 0;
      if (state.bustHold >= o.bustHoldSec) {
        state.stage = 'busted';
        state.cooldown = o.cooldownSec;
        state.reason = `caught at ${policeDistance.toFixed(1)} m, speed ${Math.abs(playerSpeed).toFixed(1)} m/s`;
      } else if (state.escapeHold >= o.escapeHoldSec) {
        state.stage = 'escaped';
        state.cooldown = o.cooldownSec;
        state.reason = `lost pursuit at ${policeDistance.toFixed(0)} m for ${o.escapeHoldSec}s`;
      }
      return state;
    }
    case 'busted':
    case 'escaped': {
      state.cooldown = Math.max(0, state.cooldown - dt);
      if (state.cooldown === 0) {
        state.stage = 'inactive';
        state.speeding = 0;
        state.bustHold = 0;
        state.escapeHold = 0;
        state.reason = null;
      }
      return state;
    }
    default:
      throw new RangeError(`stepPursuit: unknown stage ${state.stage}`);
  }
}
