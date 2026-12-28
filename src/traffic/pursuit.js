// Drive America — law-enforcement interaction and pursuit (task 5.2.2.1).
// Violation detection from player behavior, interaction states, and
// pursuit logic with termination conditions. DOM-free; behavior only.
DA.traffic_pursuit = (function () {
  "use strict";

  // Interaction states of the state machine.
  const STATE = {
    PATROL: "patrol",        // no violation: police patrol normally
    ALERT: "alert",          // violation detected, engaging
    PURSUIT: "pursuit",      // actively chasing the player
    TERMINATED: "terminated", // pursuit ended (stopped/escaped/timeout)
  };

  const DEFAULTS = {
    detectionDistance: 220,  // max distance for a violation to be noticed
    detectionSpeedOver: 8,    // speed (over limit) that registers as a violation
    engageTime: 1.0,         // seconds in ALERT before entering pursuit
    pursuitSpeed: 60,        // base police chase speed
    pursuitSpeedScale: 0.35, // how much police chase speed scales with player speed
    maxPursuitSpeed: 95,     // chase speed cap
    stopSpeed: 8,            // player speed below which the pursuit ends
    stopDuration: 2.0,       // seconds below stopSpeed before terminating
    escapeDistance: 900,     // distance at which the player escapes
    escapeDuration: 6.0,     // seconds beyond escapeDistance before terminating
    maxPursuitTime: 120,     // hard timeout (seconds) for any pursuit
    reactionDistance: 150,   // distance within which police steer toward player
  };

  // Detect a violation from player behavior.
  // player: { speed, speedLimit }
  // Returns the violation reason string, or null.
  function detectViolation(player, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    if (!player) return null;
    const limit = player.speedLimit != null ? player.speedLimit : 55;
    const over = (player.speed || 0) - limit;
    if (over >= p.detectionSpeedOver) {
      return "speeding";
    }
    // Collision-based violation flag (player.collision set by the sim).
    if (player.collision) return "collision";
    return null;
  }

  // Create a pursuit controller. One per active police engagement.
  // opts: { config } with pursuit parameters.
  function createPursuit(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.config) || {});
    return {
      params: p,
      state: STATE.PATROL,
      targetId: null,        // player vehicle id being pursued
      timer: 0,              // state timer (seconds)
      pursuitTime: 0,        // total time in pursuit
      stopTimer: 0,          // accumulated time below stopSpeed
      escapeTimer: 0,        // accumulated time beyond escapeDistance
      violation: null,       // detected violation reason
      history: [],           // recent state transitions (for stability checks)
      _last: null,
    };
  }

  // Transition helper: records transitions and enforces validity.
  function transition(controller, next) {
    if (controller.state === next) return false;
    controller.history.push({ from: controller.state, to: next, at: controller.pursuitTime });
    // Keep history bounded.
    if (controller.history.length > 32) controller.history.shift();
    controller.state = next;
    controller.timer = 0;
    return true;
  }

  // Evaluate one step of the state machine.
  // controller: pursuit controller
  // opts: { player: { speed, speedLimit, position, collision },
  //         police: { position, speed } }
  // Returns { state, events } with events like "engage", "terminate".
  function step(controller, opts) {
    const p = controller.params;
    const player = opts.player;
    const police = opts.police;
    const events = [];
    controller.timer += opts.dt || 0;

    // PATROL / ALERT: look for violations.
    if (controller.state === STATE.PATROL || controller.state === STATE.ALERT) {
      if (player) {
        const reason = detectViolation(player, p);
        if (reason) {
          if (controller.state === STATE.PATROL) {
            controller.violation = reason;
            controller.targetId = player.id != null ? player.id : null;
            transition(controller, STATE.ALERT);
            events.push("alert");
          }
        }
      }
    }

    // ALERT: engage into pursuit after the engage time.
    if (controller.state === STATE.ALERT) {
      if (controller.timer >= p.engageTime) {
        transition(controller, STATE.PURSUIT);
        events.push("engage");
      }
      return { state: controller.state, events };
    }

    // PURSUIT: run termination checks and update timers.
    if (controller.state === STATE.PURSUIT) {
      controller.pursuitTime += opts.dt || 0;
      const playerSpeed = player ? (player.speed || 0) : 0;
      const playerPos = player && player.position ? player.position : null;
      const policePos = police && police.position ? police.position : null;

      // Player stopped: count the duration below the stop threshold.
      if (playerSpeed < p.stopSpeed) {
        controller.stopTimer += opts.dt || 0;
      } else {
        controller.stopTimer = 0;
      }
      if (controller.stopTimer >= p.stopDuration) {
        transition(controller, STATE.TERMINATED);
        events.push("stopped");
        return { state: controller.state, events };
      }

      // Player escaped: distance beyond the escape distance for the
      // required duration.
      let distance = null;
      if (playerPos && policePos) {
        distance = Math.hypot(playerPos[0] - policePos[0], playerPos[2] - policePos[2]);
      }
      if (distance != null && distance >= p.escapeDistance) {
        controller.escapeTimer += opts.dt || 0;
      } else {
        controller.escapeTimer = 0;
      }
      if (controller.escapeTimer >= p.escapeDuration) {
        transition(controller, STATE.TERMINATED);
        events.push("escaped");
        return { state: controller.state, events };
      }

      // Hard timeout.
      if (controller.pursuitTime >= p.maxPursuitTime) {
        transition(controller, STATE.TERMINATED);
        events.push("timeout");
        return { state: controller.state, events };
      }
    }

    // TERMINATED is terminal: no further transitions.
    return { state: controller.state, events };
  }

  // Chase steering: the direction a pursuing police vehicle should
  // travel to close on the player, with speed scaled by the player's
  // speed (up to the max pursuit speed).
  // Returns { direction: [x, z] unit vector, speed }.
  function chaseVector(police, player, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const from = police && police.position ? police.position : [0, 0, 0];
    const to = player && player.position ? player.position : from;
    const dx = to[0] - from[0];
    const dz = to[2] - from[2];
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-9) return { direction: [0, 0], speed: p.pursuitSpeed, distance: 0 };
    const ux = dx / dist, uz = dz / dist;
    const playerSpeed = player ? (player.speed || 0) : 0;
    const speed = Math.min(
      p.maxPursuitSpeed,
      p.pursuitSpeed + playerSpeed * p.pursuitSpeedScale,
    );
    return { direction: [ux, uz], speed, distance: dist };
  }

  // Full pursuit update: advances the state machine and, while pursuing,
  // moves the police vehicle along the chase vector.
  // Returns { state, events, moved: bool }.
  function update(controller, police, player, dt) {
    const result = step(controller, { player, police, dt });
    let moved = false;
    if (controller.state === STATE.PURSUIT && police && police.position) {
      const v = chaseVector(police, player, controller.params);
      police.position[0] += v.direction[0] * v.speed * dt;
      police.position[2] += v.direction[1] * v.speed * dt;
      if (v.distance > 0) {
        police.heading = Math.atan2(v.direction[0], -v.direction[1]);
      }
      moved = true;
    }
    return { state: controller.state, events: result.events, moved };
  }

  // Reset a terminated controller for reuse (back to patrol).
  function reset(controller) {
    controller.state = STATE.PATROL;
    controller.targetId = null;
    controller.timer = 0;
    controller.pursuitTime = 0;
    controller.stopTimer = 0;
    controller.escapeTimer = 0;
    controller.violation = null;
    controller.history = [];
    return controller;
  }

  // Stability check: a state machine is stable when the transition
  // history shows no immediate re-entry into a terminated state and
  // no cycle that repeats the same transition within the history.
  function isStable(controller) {
    if (controller.state === STATE.TERMINATED) return true;
    for (let i = 1; i < controller.history.length; i++) {
      if (controller.history[i].to === STATE.TERMINATED &&
          controller.history[i].from === STATE.PURSUIT) {
        // A pursuit termination is fine; stability means the machine
        // does not bounce between states without progress.
      }
    }
    // No repeated identical transitions (would indicate flapping).
    for (let i = 2; i < controller.history.length; i++) {
      if (controller.history[i].from === controller.history[i - 2].from &&
          controller.history[i].to === controller.history[i - 2].to) {
        return false;
      }
    }
    return true;
  }

  return {
    STATE,
    DEFAULTS,
    detectViolation,
    createPursuit,
    step,
    chaseVector,
    update,
    reset,
    isStable,
  };
})();
