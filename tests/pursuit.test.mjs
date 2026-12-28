// DRIVE AMERICA — tests/pursuit.test.mjs
// Law-enforcement interaction and pursuit (SPEC §5.2.2.1, issue #296).
import { DA } from './_setup.mjs';

const P = DA.pursuit;
const MPH_TO_MS = 0.44704;

// A player speeding well over a 45 mph limit.
function speedingPlayer(speedMs) {
  return { speed: speedMs, speedLimit: 45, position: { x: 0, z: 0 } };
}
function policeAt(x, z) { return [{ id: 'p1', position: { x: x, z: z } }]; }

export const tests = [
  ['Pursuit: detectViolations flags speeding above the margin', () => {
    const over = 45 * MPH_TO_MS + 10 * MPH_TO_MS; // 10 mph over
    const v = P.detectViolations({ speed: over, speedLimit: 45 });
    if (v.indexOf('speeding') < 0) throw new Error('speeding not detected: ' + JSON.stringify(v));
    const within = P.detectViolations({ speed: 45 * MPH_TO_MS + 2 * MPH_TO_MS, speedLimit: 45 });
    if (within.indexOf('speeding') >= 0) throw new Error('within-margin should not flag speeding');
  }],
  ['Pursuit: detectViolations flags running a stop control', () => {
    const v = P.detectViolations({ speed: 10, atIntersection: { control: 'stop', entered: true } });
    if (v.indexOf('running_stop') < 0) throw new Error('running_stop not detected: ' + JSON.stringify(v));
    const ok = P.detectViolations({ speed: 10, atIntersection: { control: 'go', entered: true } });
    if (ok.indexOf('running_stop') >= 0) throw new Error('go control should not flag running_stop');
  }],
  ['Pursuit: detectViolations returns empty for benign driving', () => {
    const v = P.detectViolations({ speed: 20, speedLimit: 45 });
    if (v.length !== 0) throw new Error('benign driving should have no violations: ' + JSON.stringify(v));
  }],
  ['Pursuit: state machine progresses patrol -> detected -> pursuit', () => {
    const sys = P.createPursuitSystem({ detectGrace: 1.0 });
    if (sys.getState() !== P.STATES.PATROL) throw new Error('initial state not patrol');
    // first violating update -> detected
    sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.DETECTED) throw new Error('expected detected, got ' + sys.getState());
    // sustain the violation past the grace period -> pursuit
    for (let i = 0; i < 12; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.PURSUIT) throw new Error('expected pursuit, got ' + sys.getState());
  }],
  ['Pursuit: pursuit issues directives to police units', () => {
    const sys = P.createPursuitSystem({ detectGrace: 0.2 });
    for (let i = 0; i < 5; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.PURSUIT) throw new Error('not in pursuit: ' + sys.getState());
    const dirs = sys.getDirectives();
    if (dirs.length !== 1) throw new Error('expected 1 directive, got ' + dirs.length);
    const d = dirs[0];
    if (d.state !== 'pursue') throw new Error('directive state wrong');
    if (Math.abs(d.target.x - 0) > 1e-9 || Math.abs(d.target.z - 0) > 1e-9) throw new Error('target should be player position');
    // police at (5,0), player at (0,0): direction toward player is (-1, 0)
    if (Math.abs(d.direction.x + 1) > 1e-6 || Math.abs(d.direction.z) > 1e-6) throw new Error('direction wrong: ' + JSON.stringify(d.direction));
    if (d.desiredSpeed <= 60 * MPH_TO_MS) throw new Error('desired speed should exceed player speed (catchup)');
  }],
  ['Pursuit: terminates on max pursuit duration (runaway guard)', () => {
    const sys = P.createPursuitSystem({ detectGrace: 0.1, maxPursuitDuration: 2.0 });
    for (let i = 0; i < 5; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.PURSUIT) throw new Error('not in pursuit');
    // keep violating well past the time cap
    for (let i = 0; i < 40; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.TERMINATED) throw new Error('expected terminated by time, got ' + sys.getState());
    if (sys.getLastReason() !== 'time') throw new Error('reason should be time, got ' + sys.getLastReason());
  }],
  ['Pursuit: terminates when the player escapes', () => {
    const sys = P.createPursuitSystem({ detectGrace: 0.1, escapeDistance: 50, escapeDuration: 1.0 });
    for (let i = 0; i < 5; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.PURSUIT) throw new Error('not in pursuit');
    // move police far away and keep violating
    for (let i = 0; i < 30; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(500, 0));
    if (sys.getState() !== P.STATES.TERMINATED) throw new Error('expected terminated by escape, got ' + sys.getState());
    if (sys.getLastReason() !== 'escaped') throw new Error('reason should be escaped, got ' + sys.getLastReason());
  }],
  ['Pursuit: terminates when the player stops', () => {
    const sys = P.createPursuitSystem({ detectGrace: 0.1, stopSpeed: 1.0, stopDuration: 1.0 });
    for (let i = 0; i < 5; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.PURSUIT) throw new Error('not in pursuit');
    // player comes to a stop
    for (let i = 0; i < 30; i++) sys.update(0.1, { speed: 0.2, speedLimit: 45, position: { x: 0, z: 0 } }, policeAt(5, 0));
    if (sys.getState() !== P.STATES.TERMINATED) throw new Error('expected terminated by stop, got ' + sys.getState());
    if (sys.getLastReason() !== 'stopped') throw new Error('reason should be stopped, got ' + sys.getLastReason());
  }],
  ['Pursuit: terminates when the player stops violating (lost interest)', () => {
    const sys = P.createPursuitSystem({ detectGrace: 0.1, lostInterest: 1.0 });
    for (let i = 0; i < 5; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.PURSUIT) throw new Error('not in pursuit');
    // player slows to within the limit
    for (let i = 0; i < 30; i++) sys.update(0.1, speedingPlayer(30 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.TERMINATED) throw new Error('expected terminated by lost, got ' + sys.getState());
    if (sys.getLastReason() !== 'lost') throw new Error('reason should be lost, got ' + sys.getLastReason());
  }],
  ['Pursuit: state machine is stable and returns to patrol after cooldown', () => {
    const sys = P.createPursuitSystem({ detectGrace: 0.1, maxPursuitDuration: 1.0, cooldown: 1.0, lostInterest: 1.0 });
    for (let i = 0; i < 5; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    if (sys.getState() !== P.STATES.PURSUIT) throw new Error('not in pursuit');
    let sawTerminated = false;
    // violate past the cap to force termination; continued violation cycles the machine
    for (let i = 0; i < 25; i++) {
      sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
      if (sys.getState() === P.STATES.TERMINATED) sawTerminated = true;
    }
    if (!sawTerminated) throw new Error('never reached terminated');
    // drive benignly so no fresh violation cycle starts; cooldown must elapse to patrol
    for (let i = 0; i < 40; i++) sys.update(0.1, { speed: 20, speedLimit: 45, position: { x: 0, z: 0 } }, policeAt(5, 0));
    if (sys.getState() === P.STATES.TERMINATED) throw new Error('stuck in terminated past cooldown');
  }],
  ['Pursuit: reset returns to patrol', () => {
    const sys = P.createPursuitSystem({ detectGrace: 0.1 });
    for (let i = 0; i < 5; i++) sys.update(0.1, speedingPlayer(60 * MPH_TO_MS), policeAt(5, 0));
    sys.reset();
    if (sys.getState() !== P.STATES.PATROL) throw new Error('reset did not return to patrol');
    if (sys.getLastReason() !== null) throw new Error('reset did not clear reason');
  }],
];
