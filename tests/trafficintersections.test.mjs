// DRIVE AMERICA — tests/trafficintersections.test.mjs
// Intersection behavior and right-of-way (SPEC §5.1.3.1, issue #293).
import { DA } from './_setup.mjs';

const TI = DA.trafficIntersections;

// A standard 4-way crossing: road 0 vertical (x=0, z -100..100),
// road 1 horizontal (z=0, x -100..100). They cross at (0,0).
const ROAD_V = { id: 0, points: [[0, 0, -100], [0, 0, 100]], surface: { type: 'arterial' }, width: 12, speedLimit: 40 };
const ROAD_H = { id: 1, points: [[-100, 0, 0], [100, 0, 0]], surface: { type: 'arterial' }, width: 12, speedLimit: 40 };
const IX = { x: 0, z: 0, roads: [0, 1], turningRadius: 8, type: 'standard' };
const ROADS = [ROAD_V, ROAD_H];

function makeApproaches(controls) {
  const approaches = TI.buildApproaches(IX, ROADS);
  if (controls) for (const a of approaches) a.control = controls[a.id];
  return approaches;
}

export const tests = [
  ['TrafficInt: right-of-way priority ranks go>yield>stop', () => {
    if (TI.rightOfWayPriority('go') !== 3) throw new Error('go priority');
    if (TI.rightOfWayPriority('yield') !== 2) throw new Error('yield priority');
    if (TI.rightOfWayPriority('stop') !== 1) throw new Error('stop priority');
  }],
  ['TrafficInt: roadTangentAt returns unit road tangent', () => {
    const t = TI.roadTangentAt(ROAD_V, 0, 0);
    if (Math.abs(t.x) > 1e-9 || Math.abs(t.z - 1) > 1e-9) throw new Error('vertical tangent wrong: ' + JSON.stringify(t));
    const h = TI.roadTangentAt(ROAD_H, 0, 0);
    if (Math.abs(h.x - 1) > 1e-9 || Math.abs(h.z) > 1e-9) throw new Error('horizontal tangent wrong: ' + JSON.stringify(h));
  }],
  ['TrafficInt: buildApproaches yields one approach per direction', () => {
    const ap = TI.buildApproaches(IX, ROADS);
    if (ap.length !== 4) throw new Error('expected 4 approaches, got ' + ap.length);
    const ids = ap.map((a) => a.id).sort();
    if (ids.join(',') !== '0:+,0:-,1:+,1:-') throw new Error('approach ids wrong: ' + ids.join(','));
  }],
  ['TrafficInt: opposite detects antiparallel directions', () => {
    const a = { dir: { x: 0, z: 1 } }, b = { dir: { x: 0, z: -1 } }, c = { dir: { x: 1, z: 0 } };
    if (!TI.opposite(a, b)) throw new Error('antiparallel should be opposite');
    if (TI.opposite(a, c)) throw new Error('perpendicular should not be opposite');
  }],
  ['TrafficInt: conflictMatrix links only non-opposite approaches', () => {
    const ap = makeApproaches();
    const m = TI.conflictMatrix(ap);
    // 0:+ conflicts with 1:+ and 1:- (perpendicular), not with 0:- (opposite)
    const c0 = m.get('0:+');
    if (!c0.has('1:+') || !c0.has('1:-')) throw new Error('0:+ should conflict with both horizontal approaches');
    if (c0.has('0:-')) throw new Error('0:+ should not conflict with opposite 0:-');
    if (c0.size !== 2) throw new Error('0:+ should have exactly 2 conflicts, got ' + c0.size);
  }],
  ['TrafficInt: assignControls gives opposite pairs the same control', () => {
    const ap = TI.assignControls(makeApproaches(), { pattern: ['go', 'stop'] });
    const byId = new Map(ap.map((a) => [a.id, a]));
    if (byId.get('0:+').control !== byId.get('0:-').control) throw new Error('opposite pair 0 controls differ');
    if (byId.get('1:+').control !== byId.get('1:-').control) throw new Error('opposite pair 1 controls differ');
    if (byId.get('0:+').control === byId.get('1:+').control) throw new Error('the two streams should differ');
  }],
  ['TrafficInt: decideIntersection rule honors control and zone', () => {
    if (TI.decideIntersection({ control: 'go', inZone: false, conflictsInZone: false }) !== 'go') throw new Error('go+clear should go');
    if (TI.decideIntersection({ control: 'go', inZone: false, conflictsInZone: true }) !== 'yield') throw new Error('go+conflict should yield');
    if (TI.decideIntersection({ control: 'stop', inZone: false, conflictsInZone: false, hasStopped: false }) !== 'stop') throw new Error('stop not yet stopped should stop');
    if (TI.decideIntersection({ control: 'stop', inZone: false, conflictsInZone: false, hasStopped: true }) !== 'go') throw new Error('stop stopped + clear should go');
    if (TI.decideIntersection({ control: 'stop', inZone: false, conflictsInZone: true, hasStopped: true }) !== 'stop') throw new Error('stop stopped + conflict should wait');
    if (TI.decideIntersection({ control: 'yield', inZone: true }) !== 'go') throw new Error('in-zone should clear');
  }],
  ['TrafficInt: decideMerge yields when the gap is too small', () => {
    if (TI.decideMerge({ gap: 5 }) !== 'go') throw new Error('large gap should go');
    if (TI.decideMerge({ gap: 1 }) !== 'yield') throw new Error('small gap should yield');
    if (TI.decideMerge({ gap: 3, minGap: 4 }) !== 'yield') throw new Error('gap below custom minGap should yield');
    if (TI.decideMerge({ gap: null }) !== 'go') throw new Error('unknown gap should go');
  }],
  ['TrafficInt: vehicles respect right-of-way at intersections', () => {
    const ap = makeApproaches({ '0:+': 'go', '0:-': 'go', '1:+': 'stop', '1:-': 'stop' });
    const ctrl = TI.createIntersectionController(ap);
    // go-stream clears the zone and proceeds; stop-stream is held
    const a0p = ctrl.decide('0:+');
    const a0m = ctrl.decide('0:-');
    if (a0p !== 'go' || a0m !== 'go') throw new Error('go stream should proceed when clear: ' + a0p + ',' + a0m);
    ctrl.enter('0:+'); ctrl.enter('0:-');
    // stop-stream sees a conflicting approach in the zone -> must stop
    const s = ctrl.decide('1:+');
    if (s !== 'stop') throw new Error('stop stream should stop when conflict in zone: ' + s);
    ctrl.markStopped('1:+');
    if (ctrl.decide('1:+') !== 'stop') throw new Error('stop stream should wait while conflict in zone');
    // once the zone clears, the stopped stop-stream may proceed
    ctrl.exit('0:+'); ctrl.exit('0:-');
    if (ctrl.decide('1:+') !== 'go') throw new Error('stop stream should go after zone clears');
  }],
  ['TrafficInt: control assignments are honored', () => {
    const ap = makeApproaches({ '0:+': 'stop', '0:-': 'stop', '1:+': 'go', '1:-': 'go' });
    const ctrl = TI.createIntersectionController(ap);
    // stop control never enters until marked stopped and clear
    if (ctrl.decide('0:+') !== 'stop') throw new Error('stop control should stop');
    ctrl.markStopped('0:+');
    if (ctrl.decide('0:+') !== 'go') throw new Error('stopped stop control should go when clear');
    // go control proceeds
    if (ctrl.decide('1:+') !== 'go') throw new Error('go control should go when clear');
  }],
  ['TrafficInt: no collisions in a reference 4-way scenario', () => {
    const ap = TI.assignControls(makeApproaches(), { pattern: ['go', 'stop'] });
    const ctrl = TI.createIntersectionController(ap);
    const ids = ap.map((a) => a.id);
    const conflicts = ctrl.conflicts;
    // simulate a full cycle: go-stream crosses, then stop-stream crosses
    const steps = 40;
    let violations = 0;
    for (let step = 0; step < steps; step++) {
      // every approach requests entry
      for (const id of ids) {
        const action = ctrl.decide(id);
        if (action === 'go' && !ctrl.inZone(id)) {
          ctrl.enter(id);
        }
        if (action === 'stop') ctrl.markStopped(id);
      }
      // verify no two conflicting approaches occupy the zone at once
      const inZone = ids.filter((id) => ctrl.inZone(id));
      for (let i = 0; i < inZone.length; i++) {
        for (let j = i + 1; j < inZone.length; j++) {
          if (conflicts.get(inZone[i]).has(inZone[j])) violations++;
        }
      }
      // vehicles in the zone clear it after a few steps
      for (const id of inZone.slice()) ctrl.exit(id);
    }
    if (violations !== 0) throw new Error('collision violations: ' + violations);
  }],
  ['TrafficInt: controller reset clears zone and stop state', () => {
    const ap = makeApproaches({ '1:+': 'stop' });
    const ctrl = TI.createIntersectionController(ap);
    ctrl.markStopped('1:+');
    if (ctrl.decide('1:+') !== 'go') throw new Error('stopped stop stream should go when clear');
    ctrl.enter('0:+');
    ctrl.reset();
    if (ctrl.zoneCount() !== 0) throw new Error('reset did not clear zone');
    // stop state cleared by reset -> the stop control must stop again
    if (ctrl.decide('1:+') !== 'stop') throw new Error('reset did not clear stop state');
  }],
];
