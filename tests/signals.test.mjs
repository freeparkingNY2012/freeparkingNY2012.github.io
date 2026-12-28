// DRIVE AMERICA — tests/signals.test.mjs
// Intersection right-of-way + traffic lights (SPEC §6.1.2.2, issue #35).
import { DA } from './_setup.mjs';

const S = DA.signals;
const TI = DA.trafficIntersections;

// Standard 4-way crossing: road 0 vertical, road 1 horizontal, crossing at (0,0).
const ROAD_V = { id: 0, points: [[0, 0, -100], [0, 0, 100]], surface: { type: 'arterial' }, width: 12, speedLimit: 40 };
const ROAD_H = { id: 1, points: [[-100, 0, 0], [100, 0, 0]], surface: { type: 'arterial' }, width: 12, speedLimit: 40 };
const IX = { x: 0, z: 0, roads: [0, 1], turningRadius: 8, type: 'standard' };

function makeApproaches() {
  return TI.buildApproaches(IX, [ROAD_V, ROAD_H]);
}

export const tests = [
  ['Signals: buildPhases groups mutually non-conflicting approaches', () => {
    const ap = makeApproaches();
    const conflicts = TI.conflictMatrix(ap);
    const phases = S.buildPhases(ap, conflicts);
    if (phases.length !== 2) throw new Error('expected 2 phases for a 4-way, got ' + phases.length);
    // each phase must be internally non-conflicting
    for (const phase of phases) {
      for (let i = 0; i < phase.length; i++) {
        for (let j = i + 1; j < phase.length; j++) {
          if (conflicts.get(phase[i]).has(phase[j]))
            throw new Error('phase has conflicting approaches: ' + phase[i] + ' & ' + phase[j]);
        }
      }
    }
    // the two phases together should cover all four approaches
    const all = phases.flat();
    if (all.length !== 4) throw new Error('phases should cover all approaches, got ' + all.length);
  }],
  ['Signals: controls() grants go to one phase group and stop to others', () => {
    const ap = makeApproaches();
    const ctrl = S.createSignalController(ap, { greenDuration: 10, allRedDuration: 0 });
    const c = ctrl.controls();
    const green = Object.keys(c).filter((id) => c[id] === 'go');
    const red = Object.keys(c).filter((id) => c[id] === 'stop');
    if (green.length === 0 || red.length === 0) throw new Error('expected both green and red approaches');
    // exactly one opposite pair is green
    if (green.length !== 2) throw new Error('expected 2 green approaches, got ' + green.length);
  }],
  ['Signals: no two conflicting approaches are green at once (all phases)', () => {
    const ap = makeApproaches();
    const conflicts = TI.conflictMatrix(ap);
    const ctrl = S.createSignalController(ap, { greenDuration: 1, allRedDuration: 0 });
    const phases = ctrl.getPhases();
    // advance through every phase and check the green set is conflict-free
    for (let step = 0; step < phases.length * 2; step++) {
      ctrl.update(1);
      const c = ctrl.controls();
      const green = Object.keys(c).filter((id) => c[id] === 'go');
      for (let i = 0; i < green.length; i++) {
        for (let j = i + 1; j < green.length; j++) {
          if (conflicts.get(green[i]).has(green[j]))
            throw new Error('conflicting approaches green together: ' + green[i] + ' & ' + green[j]);
        }
      }
    }
  }],
  ['Signals: update cycles through phases', () => {
    const ap = makeApproaches();
    const ctrl = S.createSignalController(ap, { greenDuration: 5, allRedDuration: 0 });
    const phase0 = ctrl.controls();
    // advance past one green duration -> next phase
    ctrl.update(5);
    const phase1 = ctrl.controls();
    const g0 = Object.keys(phase0).filter((id) => phase0[id] === 'go').join(',');
    const g1 = Object.keys(phase1).filter((id) => phase1[id] === 'go').join(',');
    if (g0 === g1) throw new Error('phase did not change after green duration: ' + g0);
  }],
  ['Signals: all-red clearance gives stop to every approach', () => {
    const ap = makeApproaches();
    const ctrl = S.createSignalController(ap, { greenDuration: 1, allRedDuration: 1 });
    ctrl.update(1); // end of green -> all-red
    if (ctrl.getMode() !== 'allred') throw new Error('expected allred mode, got ' + ctrl.getMode());
    const c = ctrl.controls();
    for (const id of Object.keys(c)) if (c[id] !== 'stop') throw new Error('all-red should stop all: ' + id);
    ctrl.update(1); // end of all-red -> next green
    if (ctrl.getMode() !== 'green') throw new Error('expected green after all-red, got ' + ctrl.getMode());
  }],
  ['Signals: indication exposes green/red sets for a HUD', () => {
    const ap = makeApproaches();
    const ctrl = S.createSignalController(ap);
    const ind = ctrl.indication();
    if (!ind.mode || !Array.isArray(ind.green) || !Array.isArray(ind.red)) throw new Error('indication shape wrong: ' + JSON.stringify(ind));
    if (ind.green.length + ind.red.length !== 4) throw new Error('indication should cover all approaches');
  }],
  ['Signals: no two conflicting agents enter the junction box simultaneously', () => {
    const ap = makeApproaches();
    const signal = S.createSignalController(ap, { greenDuration: 2, allRedDuration: 1 });
    const ctrl = TI.createIntersectionController(ap);
    const conflicts = ctrl.conflicts;
    const ids = ap.map((a) => a.id);
    let violations = 0;
    // run several full signal cycles; vehicles attempt to enter on green
    for (let step = 0; step < 60; step++) {
      signal.update(0.1);
      // sync the signal's current controls into the right-of-way controller
      ctrl.setControls(signal.controls());
      // every approach requests entry
      for (const id of ids) {
        const action = ctrl.decide(id);
        if (action === 'stop') ctrl.markStopped(id);
        if (action === 'go' && !ctrl.inZone(id)) ctrl.enter(id);
      }
      // verify no two conflicting approaches occupy the zone at once
      const inZone = ids.filter((id) => ctrl.inZone(id));
      for (let i = 0; i < inZone.length; i++) {
        for (let j = i + 1; j < inZone.length; j++) {
          if (conflicts.get(inZone[i]).has(inZone[j])) violations++;
        }
      }
      // vehicles in the zone clear it (simplified: clear each step)
      for (const id of inZone) ctrl.exit(id);
    }
    if (violations !== 0) throw new Error('junction-box collision violations: ' + violations);
  }],
  ['Signals: reset returns to the first phase, green', () => {
    const ap = makeApproaches();
    const ctrl = S.createSignalController(ap, { greenDuration: 1, allRedDuration: 0 });
    ctrl.update(3);
    ctrl.reset();
    if (ctrl.getMode() !== 'green') throw new Error('reset should be green');
    if (ctrl.currentPhase() !== 0) throw new Error('reset should return to phase 0');
  }],
];
