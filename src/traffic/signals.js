// DRIVE AMERICA — traffic/signals.js
// Intersection right-of-way + traffic lights (SPEC §6.1.2.2, issue #35).
// Signal state machine at junctions: assigns 'go'/'stop' controls to approach
// groups in phases, with all-red clearance between phases. DOM-free and
// deterministic.
//
// The signal assigns controls; the right-of-way controller (traffic/intersections.js,
// #293) enforces them so that no two conflicting approaches enter the junction
// box simultaneously. A phase's 'go' set is built to be mutually non-conflicting
// (opposite approaches share a phase), so the signal itself never grants 'go'
// to conflicting approaches at the same time.
//
// Player-facing indication is exposed as data (indication()) for a HUD to
// render; this module does no DOM work.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.signals = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    greenDuration: 8.0,     // s each phase stays green
    allRedDuration: 2.0,    // s all-red clearance between phases
  };

  // Build signal phases from a conflict graph. Each phase is a maximal set of
  // mutually non-conflicting approaches (opposite approaches share a phase).
  // Returns [[approachId, ...], ...].
  function buildPhases(approaches, conflicts) {
    const ids = approaches.map((a) => a.id);
    const seen = new Set();
    const phases = [];
    for (const id of ids) {
      if (seen.has(id)) continue;
      const group = [id];
      const set = conflicts.get(id) || new Set();
      for (const other of ids) {
        if (other === id) continue;
        if (!set.has(other)) group.push(other); // non-conflicting with id
      }
      for (const g of group) seen.add(g);
      phases.push(group);
    }
    return phases;
  }

  // Create a traffic signal controller for an intersection's approaches.
  // approaches: [{ id, dir }] (e.g. from trafficIntersections.buildApproaches).
  function createSignalController(approaches, options) {
    options = options || {};
    const cfg = Object.assign({}, DEFAULTS, options);
    cfg.greenDuration = Math.max(0.1, Number(cfg.greenDuration) || DEFAULTS.greenDuration);
    cfg.allRedDuration = Math.max(0, Number(cfg.allRedDuration) || DEFAULTS.allRedDuration);

    const conflicts = DA.trafficIntersections.conflictMatrix(approaches);
    const phases = buildPhases(approaches, conflicts);
    const allIds = approaches.map((a) => a.id);

    let phaseIndex = 0;
    let mode = 'green';     // 'green' | 'allred'
    let timer = 0;

    // Current control assignment per approach: 'go' or 'stop'.
    function controls() {
      const out = {};
      for (const id of allIds) out[id] = 'stop';
      if (mode === 'green' && phases.length) {
        for (const id of phases[phaseIndex]) out[id] = 'go';
      }
      return out;
    }

    // Advance the signal by dt. Cycles green -> all-red -> next phase.
    function update(dt) {
      dt = dt || 0;
      if (mode === 'green') {
        timer += dt;
        if (timer >= cfg.greenDuration) {
          if (cfg.allRedDuration > 0) { mode = 'allred'; timer = 0; }
          else { phaseIndex = (phaseIndex + 1) % phases.length; timer = 0; }
        }
      } else { // allred
        timer += dt;
        if (timer >= cfg.allRedDuration) {
          phaseIndex = (phaseIndex + 1) % phases.length;
          mode = 'green';
          timer = 0;
        }
      }
    }

    // Data for a HUD to render (no DOM).
    function indication() {
      const green = [], red = [];
      const c = controls();
      for (const id of allIds) { (c[id] === 'go' ? green : red).push(id); }
      return { mode: mode, phaseIndex: phaseIndex, green: green, red: red, phaseCount: phases.length };
    }

    function currentPhase() { return phaseIndex; }
    function getMode() { return mode; }
    function getPhases() { return phases.slice(); }

    function reset() { phaseIndex = 0; mode = 'green'; timer = 0; }

    return {
      update: update,
      controls: controls,
      indication: indication,
      currentPhase: currentPhase,
      getMode: getMode,
      getPhases: getPhases,
      reset: reset,
      get config() { return cfg; },
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    buildPhases: buildPhases,
    createSignalController: createSignalController,
  };
});
