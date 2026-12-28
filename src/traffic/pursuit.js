// DRIVE AMERICA — traffic/pursuit.js
// Law-enforcement interaction and pursuit (SPEC §5.2.2.1, issue #296).
// Violation detection, interaction states, and pursuit logic with termination
// conditions. DOM-free and deterministic. Behavior only — no radio/UI.
//
// Interaction state machine:
//   patrol --(violation)--> detected --(violation sustained)--> pursuit
//      ^                        |                                   |
//      |----(clear, cooldown)---|---------(termination)-----------> terminated
//
// Transitions are guarded by sustained timers so the machine is stable and does
// not oscillate on a single non-violating step. Termination conditions (escaped,
// stopped, timed out, lost interest) guard against runaway pursuits.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.pursuit = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STATES = { PATROL: 'patrol', DETECTED: 'detected', PURSUIT: 'pursuit', TERMINATED: 'terminated' };

  const DEFAULTS = {
    speedMargin: 8,            // mph over the limit that counts as speeding
    detectGrace: 1.0,          // s a violation must persist before pursuit
    lostInterest: 4.0,         // s without violation before pursuit ends (lost)
    maxPursuitDuration: 60.0,  // s hard cap on a pursuit (runaway guard)
    escapeDistance: 150,       // m beyond which the player is "escaped"
    escapeDuration: 4.0,       // s escaped before termination
    stopSpeed: 1.0,            // m/s below which the player is "stopped"
    stopDuration: 3.0,         // s stopped before termination
    cooldown: 5.0,             // s before returning to patrol after termination
    maxPursuitSpeed: 90,       // m/s cap on police pursuit speed
    catchupSpeed: 8,           // m/s police may exceed player speed by
  };

  const MPH_TO_MS = 0.44704;

  // Detect violations from player behavior. playerState = { speed (m/s),
  // speedLimit (mph, optional), atIntersection (optional { control }) }.
  // Returns an array of violation codes (may be empty).
  function detectViolations(playerState, context) {
    context = context || {};
    const violations = [];
    const speed = playerState.speed;
    // speeding: player speed exceeds the road limit by the configured margin
    if (playerState.speedLimit != null && Number.isFinite(speed)) {
      const limitMs = playerState.speedLimit * MPH_TO_MS;
      const marginMs = (context.speedMargin != null ? context.speedMargin : DEFAULTS.speedMargin) * MPH_TO_MS;
      if (speed > limitMs + marginMs) violations.push('speeding');
    }
    // running a stop control at an intersection
    if (playerState.atIntersection && playerState.atIntersection.control === 'stop' &&
        playerState.atIntersection.entered && Number.isFinite(speed) && speed > 0.5) {
      violations.push('running_stop');
    }
    // off-road / reckless: extreme speed variance flagged via context
    if (context.reckless) violations.push('reckless');
    return violations;
  }

  // Create a pursuit system. config overrides DEFAULTS.
  function createPursuitSystem(config) {
    const cfg = Object.assign({}, DEFAULTS, config || {});
    let state = STATES.PATROL;
    let violationTime = 0;     // s the current violation has persisted
    let benignTime = 0;        // s without a violation
    let escapeTime = 0;        // s the player has been beyond escapeDistance
    let stopTime = 0;          // s the player has been below stopSpeed
    let cooldownTime = 0;      // s since termination
    let lastReason = null;     // termination reason
    let directives = [];       // per-unit pursuit directives for the last update

    function distanceToPlayer(unit, playerPos) {
      if (!unit || !playerPos) return Infinity;
      return Math.hypot(playerPos.x - unit.position.x, playerPos.z - unit.position.z);
    }

    // Advance the state machine by dt. playerState = { speed, speedLimit,
    // atIntersection }. policeUnits = [{ id, position:{x,z} }] (optional).
    // Returns the current state.
    function update(dt, playerState, policeUnits) {
      dt = dt || 0;
      const violations = detectViolations(playerState, cfg);
      const violating = violations.length > 0;
      directives = [];

      if (state === STATES.PATROL) {
        if (violating) {
          state = STATES.DETECTED;
          violationTime = 0;
          benignTime = 0;
        } else {
          benignTime = 0;
        }
      } else if (state === STATES.DETECTED) {
        if (violating) {
          violationTime += dt;
          if (violationTime >= cfg.detectGrace) {
            state = STATES.PURSUIT;
            violationTime = 0;
            benignTime = 0;
            escapeTime = 0;
            stopTime = 0;
          }
        } else {
          // violation cleared before confirmation -> back to patrol
          state = STATES.PATROL;
          violationTime = 0;
        }
      } else if (state === STATES.PURSUIT) {
        // termination conditions (runaway guards)
        let terminate = null;
        if (violating) violationTime += dt; else violationTime = 0;

        // player stopped
        if (playerState.speed != null && playerState.speed < cfg.stopSpeed) {
          stopTime += dt;
          if (stopTime >= cfg.stopDuration) terminate = 'stopped';
        } else {
          stopTime = 0;
        }

        // player escaped: far from every police unit
        let minDist = Infinity;
        if (policeUnits && policeUnits.length) {
          for (const u of policeUnits) {
            const d = distanceToPlayer(u, playerState.position);
            if (d < minDist) minDist = d;
          }
        }
        if (minDist > cfg.escapeDistance) {
          escapeTime += dt;
          if (escapeTime >= cfg.escapeDuration) terminate = 'escaped';
        } else {
          escapeTime = 0;
        }

        // hard time cap
        if (violationTime >= cfg.maxPursuitDuration) terminate = 'time';

        // lost interest: player stopped violating for long enough
        if (!violating) {
          benignTime += dt;
          if (benignTime >= cfg.lostInterest) terminate = 'lost';
        } else {
          benignTime = 0;
        }

        if (terminate) {
          state = STATES.TERMINATED;
          lastReason = terminate;
          cooldownTime = 0;
        } else {
          // issue pursuit directives to each police unit
          for (const u of (policeUnits || [])) {
            const dx = playerState.position.x - u.position.x;
            const dz = playerState.position.z - u.position.z;
            const dist = Math.hypot(dx, dz) || 1e-9;
            const dir = { x: dx / dist, z: dz / dist };
            const desired = Math.min(cfg.maxPursuitSpeed, (playerState.speed || 0) + cfg.catchupSpeed);
            directives.push({ unitId: u.id, state: 'pursue', target: playerState.position, direction: dir, desiredSpeed: desired, distance: dist });
          }
        }
      } else if (state === STATES.TERMINATED) {
        cooldownTime += dt;
        if (cooldownTime >= cfg.cooldown) {
          state = STATES.PATROL;
          lastReason = null;
          violationTime = 0;
          benignTime = 0;
        }
      }

      return state;
    }

    function getState() { return state; }
    function getDirectives() { return directives; }
    function getLastReason() { return lastReason; }
    function reset() {
      state = STATES.PATROL;
      violationTime = 0; benignTime = 0; escapeTime = 0; stopTime = 0; cooldownTime = 0;
      lastReason = null; directives = [];
    }

    return {
      update: update,
      getState: getState,
      getDirectives: getDirectives,
      getLastReason: getLastReason,
      reset: reset,
      get config() { return cfg; },
    };
  }

  return {
    STATES: STATES,
    DEFAULTS: DEFAULTS,
    detectViolations: detectViolations,
    createPursuitSystem: createPursuitSystem,
  };
});
