// Pure police stop/outcome state machine for Issue #36.
// No DOM, rendering, wall-clock, or save-storage dependencies. The main game
// owns pursuit activation and vehicle physics; this module owns interaction
// transitions and one-shot outcome accounting.

export const POLICE_PHASES = Object.freeze({
  IDLE: 'idle', PURSUE: 'pursue', STOPPED: 'stopped', OUTCOME: 'outcome', COOLDOWN: 'cooldown',
});
export const POLICE_OUTCOMES = Object.freeze({ WARNING: 'warning', TICKET: 'ticket' });
export const POLICE_STOP_SECONDS = 1.6;
export const POLICE_COOLDOWN_SECONDS = 8;

export const DEFAULT_POLICE_PROGRESS = Object.freeze({
  warnings: 0, tickets: 0, outcomes: 0, lastOutcome: null,
});

const count = (value) => Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

export function sanitizePoliceProgress(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const lastOutcome = Object.values(POLICE_OUTCOMES).includes(p.lastOutcome) ? p.lastOutcome : null;
  return {
    warnings: count(p.warnings), tickets: count(p.tickets), outcomes: count(p.outcomes),
    lastOutcome,
  };
}

export function createPoliceInteraction(progress = null) {
  const p = sanitizePoliceProgress(progress);
  return {
    phase: POLICE_PHASES.IDLE, stopElapsed: 0, outcome: null, cooldownRemaining: 0,
    ...p,
  };
}

function event(type, extra = {}) { return { type, ...extra }; }
function noEvent(state) { return { state, events: [] }; }
function start(state) {
  return {
    state: { ...state, phase: POLICE_PHASES.PURSUE, stopElapsed: 0, outcome: null, cooldownRemaining: 0 },
    events: [event('pursuit')],
  };
}
function cooldown(state, seconds, type, extra = {}) {
  return {
    state: {
      ...state, phase: POLICE_PHASES.COOLDOWN, cooldownRemaining: seconds,
      stopElapsed: 0, outcome: null,
    },
    events: [event(type, extra)],
  };
}
function duration(value, fallback) {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function startPolicePursuit(state) {
  if (!state || state.phase !== POLICE_PHASES.IDLE || state.cooldownRemaining > 0) {
    return { state, events: [] };
  }
  return start(state);
}

/**
 * Advance one interaction step. Input is deliberately small and deterministic:
 * close/slow describe the player relative to the patrol; pursuitRequested is
 * the existing speeding trigger; escaped means the patrol has lost the player.
 * An outcome remains visible until the player drives off or escapes, so it
 * cannot be issued repeatedly for the same stop.
 */
export function updatePoliceInteraction(state, input = {}) {
  if (!state || !Object.values(POLICE_PHASES).includes(state.phase)) {
    return updatePoliceInteraction(createPoliceInteraction(state), input);
  }
  const dt = duration(input.dt, 0);
  const close = input.close === true;
  const slow = input.slow === true;
  const pursuitRequested = input.pursuitRequested === true;
  const escaped = input.escaped === true;
  const drivingOff = input.drivingOff === true;
  const stopSeconds = duration(input.stopSeconds, POLICE_STOP_SECONDS);
  const cooldownSeconds = duration(input.cooldownSeconds, POLICE_COOLDOWN_SECONDS);
  let next = { ...state };

  if (next.phase === POLICE_PHASES.COOLDOWN) {
    next.cooldownRemaining = Math.max(0, (Number.isFinite(next.cooldownRemaining) ? next.cooldownRemaining : 0) - dt);
    if (next.cooldownRemaining > 0) return { state: next, events: [] };
    next.phase = POLICE_PHASES.IDLE;
    next.stopElapsed = 0;
    next.outcome = null;
    return { state: next, events: [event('cooldownComplete')] };
  }

  if (next.phase === POLICE_PHASES.IDLE) {
    return pursuitRequested ? start(next) : noEvent(next);
  }

  if (next.phase === POLICE_PHASES.PURSUE) {
    if (escaped) return cooldown(next, cooldownSeconds, 'escaped');
    if (close && slow) {
      next.phase = POLICE_PHASES.STOPPED;
      next.stopElapsed = 0;
      return { state: next, events: [event('stopped')] };
    }
    return noEvent(next);
  }

  if (next.phase === POLICE_PHASES.STOPPED) {
    if (escaped) return cooldown(next, cooldownSeconds, 'escaped');
    if (!close || !slow || drivingOff) {
      next.phase = POLICE_PHASES.PURSUE;
      next.stopElapsed = 0;
      return { state: next, events: [event('stopCancelled')] };
    }
    next.stopElapsed = (Number.isFinite(next.stopElapsed) ? next.stopElapsed : 0) + dt;
    if (next.stopElapsed + 1e-9 < stopSeconds) return { state: next, events: [] };
    const outcome = next.outcomes === 0 ? POLICE_OUTCOMES.WARNING : POLICE_OUTCOMES.TICKET;
    next.phase = POLICE_PHASES.OUTCOME;
    next.outcome = outcome;
    next.stopElapsed = 0;
    next.outcomes += 1;
    next.lastOutcome = outcome;
    if (outcome === POLICE_OUTCOMES.WARNING) next.warnings += 1;
    else next.tickets += 1;
    return { state: next, events: [event('outcome', { outcome })] };
  }

  if (next.phase === POLICE_PHASES.OUTCOME) {
    if (escaped) return cooldown(next, cooldownSeconds, 'escaped', { outcome: next.outcome });
    if (drivingOff || !slow || !close) {
      return cooldown(next, cooldownSeconds, 'driveOff', { outcome: next.outcome });
    }
    return noEvent(next);
  }

  return noEvent(next);
}

export function policeOutcomeMessage(state) {
  if (!state || state.phase !== POLICE_PHASES.OUTCOME || !state.outcome) return '';
  return state.outcome === POLICE_OUTCOMES.WARNING
    ? 'WARNING — first stop recorded; drive off when ready'
    : 'TICKET — stop recorded; drive off when ready';
}
