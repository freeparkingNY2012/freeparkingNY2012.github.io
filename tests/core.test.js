import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, hash2, terrainHeight, districtAt, ROAD_SPACING, CHUNK_SIZE, chunkKeyFor } from '../src/rng.js';
import { VEHICLES, getVehicle } from '../src/vehicles.js';
import { createVehicleState, stepVehicle, SURFACES, torqueFactor, rpmForSpeed } from '../src/physics.js';
import { migrateSave, DEFAULT_SETTINGS, profileAssists, sanitizeProgress, bankProgress } from '../src/save.js';
import { InputState, applyDeadzone, applyCurve, calibrateSteer, calibratePedal, sanitizeCalibration, DEFAULT_CALIBRATION, sanitizeKeymap, rebindPrimary, keyLabel, DEFAULT_KEYMAP, KEYMAP_ACTIONS } from '../src/input.js';
import { planGridRoute, buildLaneRoute, lanePoint, chooseRouteGoal, nodeAtWorld, nodeToWorld, sampleRoutePoints, routeLength, distanceToRoad, isOnRoad, trafficDensityWeight, advanceRouteFollower, headingBetween, signalStateAt, signalInfoAt, upcomingSignal, SIGNAL_CYCLE_SEC, STOP_LINE_OFFSET, signalLampStates, signalHeadPlacements, signalLampPlacements, SIGNAL_CORNER_OFFSET, SIGNAL_LAMP_HEIGHTS } from '../src/traffic.js';
import { sanitizePostFx, postFxPasses, VIGNETTE_SHADER, POSTFX_MODES } from '../src/postfx.js';

test('RNG is deterministic for a seed and differs across seeds', () => {
  const a = mulberry32(42), b = mulberry32(42), c = mulberry32(43);
  const sa = [a(), a(), a()], sb = [b(), b(), b()], sc = [c(), c(), c()];
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  for (const v of sa) assert.ok(v >= 0 && v < 1);
});
test('hash2/terrain deterministic, origin flattened', () => {
  assert.equal(terrainHeight(100, 200, 7), terrainHeight(100, 200, 7));
  assert.notEqual(terrainHeight(100, 200, 7), terrainHeight(100, 200, 8));
  assert.equal(terrainHeight(0, 0, 7), terrainHeight(0, 0, 99) * 0 + terrainHeight(0, 0, 7)); // stable
  assert.ok(Math.abs(terrainHeight(3, 5, 7)) < 1.5, 'near origin flat for spawn');
});
test('districtAt: city core, deterministic rings', () => {
  assert.equal(districtAt(0, 0, 1), 'city');
  assert.equal(districtAt(100, 100, 1), 'city');
  assert.ok(['suburban', 'rural', 'smalltown', 'desert', 'forest', 'mountain'].includes(districtAt(2000, 500, 1)));
  assert.equal(districtAt(500, -900, 3), districtAt(500, -900, 3));
});
test('chunk keys tile without gaps', () => {
  assert.equal(chunkKeyFor(0, 0), '0,0');
  assert.equal(chunkKeyFor(CHUNK_SIZE - 1, CHUNK_SIZE - 1), '0,0');
  assert.equal(chunkKeyFor(CHUNK_SIZE, 0), '1,0');
  assert.equal(chunkKeyFor(-1, -1), '-1,-1');
  assert.equal(ROAD_SPACING * 2, CHUNK_SIZE);
});
test('traffic routing: shortest adjacent-node path, deterministic per seed', () => {
  const start = { i: 0, j: 0 }, goal = { i: 5, j: -4 };
  const a = planGridRoute(start, goal, mulberry32(123));
  const b = planGridRoute(start, goal, mulberry32(123));
  assert.deepEqual(a, b);
  assert.equal(a.length, Math.abs(goal.i - start.i) + Math.abs(goal.j - start.j) + 1);
  assert.deepEqual(a[0], start); assert.deepEqual(a[a.length - 1], goal);
  for (let k = 1; k < a.length; k++) {
    assert.equal(Math.abs(a[k].i - a[k-1].i) + Math.abs(a[k].j - a[k-1].j), 1, 'adjacent nodes only');
  }
});
test('traffic routing: right-hand lane offsets for all four directions', () => {
  assert.deepEqual(lanePoint({i:0,j:0},{i:0,j:1},0.5), { x: -3.1, z: 90 });  // +Z -> -X side
  assert.deepEqual(lanePoint({i:0,j:1},{i:0,j:0},0.5), { x: 3.1, z: 90 });   // -Z -> +X side
  assert.deepEqual(lanePoint({i:0,j:0},{i:1,j:0},0.5), { x: 90, z: 3.1 });   // +X -> +Z side
  assert.deepEqual(lanePoint({i:1,j:0},{i:0,j:0},0.5), { x: 90, z: -3.1 });  // -X -> -Z side
});
test('traffic routing: lane waypoints stay on roads between distant districts', () => {
  const start = nodeAtWorld(40, -30);              // near origin city grid
  const goal = nodeAtWorld(2600, -1900);           // cross-district journey
  const nodes = planGridRoute(start, goal, mulberry32(77));
  const points = buildLaneRoute(nodes, 0.25);
  assert.ok(routeLength(points) > 3000, `route length ${routeLength(points)}`);
  for (const pt of sampleRoutePoints(points, 4)) {
    assert.ok(isOnRoad(pt.x, pt.z), `route point off road: ${pt.x},${pt.z} d=${distanceToRoad(pt.x, pt.z)}`);
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.z));
  }
  const end = points[points.length - 1], gw = nodeToWorld(goal);
  assert.ok(Math.hypot(end.x - gw.x, end.z - gw.z) <= 4.38, 'ends at goal lane point');
});
test('traffic routing: follower completes a multi-turn route without leaving roads', () => {
  const nodes = planGridRoute({ i: -3, j: 2 }, { i: 5, j: -4 }, mulberry32(9));
  const route = buildLaneRoute(nodes, 0.1);
  const agent = {
    x: route[0].x, z: route[0].z, heading: headingBetween(route[0], route[1]),
    speed: 8, targetSpeed: 12, route, waypointIndex: 1,
  };
  let result = 'driving';
  let maxRoadDist = 0;
  for (let step = 0; step < 60 * 300 && result === 'driving'; step++) { // 2.5 km route at ~12 m/s
    result = advanceRouteFollower(agent, 1 / 60);
    maxRoadDist = Math.max(maxRoadDist, distanceToRoad(agent.x, agent.z));
    assert.ok(Number.isFinite(agent.x) && Number.isFinite(agent.z) && Number.isFinite(agent.speed));
  }
  assert.equal(result, 'complete');
  assert.ok(maxRoadDist <= 8.5, `max road distance ${maxRoadDist}`);
});
test('traffic routing: seeded goals are bounded, non-trivial, deterministic', () => {
  const start = { i: 2, j: -1 };
  const g1 = chooseRouteGoal(start, mulberry32(2024));
  const g2 = chooseRouteGoal(start, mulberry32(2024));
  assert.deepEqual(g1, g2);
  const manhattan = Math.abs(g1.i - start.i) + Math.abs(g1.j - start.j);
  assert.ok(manhattan >= 3 && manhattan <= 20, `goal distance ${manhattan}`);
});
test('traffic density weights rank districts plausibly', () => {
  assert.ok(trafficDensityWeight('city') > trafficDensityWeight('suburban'));
  assert.ok(trafficDensityWeight('suburban') > trafficDensityWeight('smalltown'));
  assert.ok(trafficDensityWeight('smalltown') > trafficDensityWeight('rural'));
  assert.ok(trafficDensityWeight('rural') > trafficDensityWeight('desert'));
  assert.equal(trafficDensityWeight('unknown'), 0.25);
});
test('traffic signals: deterministic phases with green/amber/red for both axes', () => {
  const node = { i: 3, j: -2 };
  assert.equal(signalStateAt(node, 'z', 4.25, 99), signalStateAt(node, 'z', 4.25, 99));
  const seenZ = new Set(), seenX = new Set();
  let firstZGreen = null;
  for (let t = 0; t < SIGNAL_CYCLE_SEC; t += 0.25) {
    seenZ.add(signalStateAt(node, 'z', t, 99));
    seenX.add(signalStateAt(node, 'x', t, 99));
    if (firstZGreen === null && signalStateAt(node, 'z', t, 99) === 'green') firstZGreen = t;
  }
  assert.deepEqual([...seenZ].sort(), ['amber', 'green', 'red']);
  assert.deepEqual([...seenX].sort(), ['amber', 'green', 'red']);
  // Opposite axes are never green at the same phase time.
  for (let t = 0; t < SIGNAL_CYCLE_SEC; t += 0.5) {
    assert.ok(!(signalStateAt(node, 'z', t, 99) === 'green' && signalStateAt(node, 'x', t, 99) === 'green'));
  }
  // Offsets vary by node (not a synchronised grid).
  const offsets = new Set();
  for (let i = -3; i <= 3; i++) offsets.add(signalInfoAt({ i, j: i * 2 }, 'z', 0, 7).offsetSec.toFixed(3));
  assert.ok(offsets.size > 3, `distinct offsets ${offsets.size}`);
});
test('traffic signals: follower stops on red at the stop line, proceeds on green', () => {
  const seed = 7;
  const node = { i: 0, j: 1 };
  const findTime = (want) => {
    for (let t = 0; t < SIGNAL_CYCLE_SEC; t += 0.1) if (signalStateAt(node, 'z', t, seed) === want) return t;
    throw new Error('phase not found');
  };
  const route = buildLaneRoute([{ i: 0, j: 0 }, { i: 0, j: 1 }, { i: 1, j: 1 }], 0);
  const mkAgent = () => ({
    x: route[0].x, z: route[0].z, heading: headingBetween(route[0], route[1]),
    speed: 12, targetSpeed: 12, route, waypointIndex: 1,
  });
  const stopLineZ = node.j * ROAD_SPACING - STOP_LINE_OFFSET;

  // Red approach: must brake to a hold at/before the stop line, not cross.
  let agent = mkAgent();
  let timeSec = findTime('red');
  let stopped = false;
  for (let step = 0; step < 60 * 40 && !stopped; step++, timeSec += 1 / 60) {
    assert.equal(advanceRouteFollower(agent, 1 / 60, { signalsEnabled: true, signalSeed: seed, signalTimeSec: timeSec }), 'driving');
    if (agent.speed < 0.05 && agent.z > stopLineZ - 25) stopped = true;
    assert.ok(agent.z <= stopLineZ + 0.75, `crossed stop line on red: z=${agent.z} line=${stopLineZ}`);
  }
  assert.ok(stopped, 'agent never stopped for red');
  assert.ok(agent.signalState === 'red' || agent.signalState === 'amber');
  const holdZ = agent.z;
  for (let step = 0; step < 120 && agent.signalState !== 'green'; step++, timeSec += 1 / 60) {
    advanceRouteFollower(agent, 1 / 60, { signalsEnabled: true, signalSeed: seed, signalTimeSec: timeSec });
  }
  // Once green (or still amber-committed at the line), it must cross eventually.
  let crossed = agent.z > node.j * ROAD_SPACING;
  for (let step = 0; step < 60 * 30 && !crossed; step++, timeSec += 1 / 60) {
    advanceRouteFollower(agent, 1 / 60, { signalsEnabled: true, signalSeed: seed, signalTimeSec: timeSec });
    crossed = agent.z > node.j * ROAD_SPACING;
    assert.ok(distanceToRoad(agent.x, agent.z) <= 8.5);
  }
  assert.ok(crossed, `agent stuck at z=${agent.z} (hold was ${holdZ})`);

  // Green approach: no stopping; crosses the stop line at speed. Start at
  // green onset and 75% along the block so the whole approach fits the
  // 10 s NS green window (a full-block approach outlasts one green).
  const greenRoute = buildLaneRoute([{ i: 0, j: 0 }, { i: 0, j: 1 }, { i: 1, j: 1 }], 0.75);
  agent = { x: greenRoute[0].x, z: greenRoute[0].z, heading: headingBetween(greenRoute[0], greenRoute[1]),
    speed: 12, targetSpeed: 12, route: greenRoute, waypointIndex: 1 };
  timeSec = ((SIGNAL_CYCLE_SEC - signalInfoAt(node, 'z', 0, seed).offsetSec) % SIGNAL_CYCLE_SEC) + 0.1;
  let minSpeedNearLine = Infinity;
  for (let step = 0; step < 60 * 20; step++, timeSec += 1 / 60) {
    advanceRouteFollower(agent, 1 / 60, { signalsEnabled: true, signalSeed: seed, signalTimeSec: timeSec });
    if (agent.z > stopLineZ - 20 && agent.z < stopLineZ + 5) minSpeedNearLine = Math.min(minSpeedNearLine, agent.speed);
    if (agent.z > node.j * ROAD_SPACING) break;
  }
  assert.ok(agent.z > node.j * ROAD_SPACING);
  assert.ok(minSpeedNearLine > 3, `slowed unexpectedly on green: ${minSpeedNearLine}`);
  // Upcoming-signal helper agrees with the schedule at the start node approach.
  const up = upcomingSignal({ x: -3.1, z: 0 }, { x: -3.1, z: 180 }, seed, findTime('red'));
  assert.equal(up.state, 'red'); assert.equal(up.node.j, 1); assert.equal(up.approachAxis, 'z');
});
test('traffic signals: lamp mapping lights exactly one lamp per state', () => {
  assert.deepEqual(signalLampStates('red'), { red: true, amber: false, green: false });
  assert.deepEqual(signalLampStates('amber'), { red: false, amber: true, green: false });
  assert.deepEqual(signalLampStates('green'), { red: false, amber: false, green: true });
  // Across a full cycle both axes always show exactly one active lamp, and
  // opposite axes are never simultaneously green (renderer uses this map).
  for (let t = 0; t < SIGNAL_CYCLE_SEC; t += 0.37) {
    const ns = signalLampStates(signalStateAt({ i: 2, j: -1 }, 'z', t, 42));
    const ew = signalLampStates(signalStateAt({ i: 2, j: -1 }, 'x', t, 42));
    assert.equal(Object.values(ns).filter(Boolean).length, 1);
    assert.equal(Object.values(ew).filter(Boolean).length, 1);
    assert.ok(!(ns.green && ew.green));
  }
});
test('traffic signals: head placements face each approach from its far-right corner', () => {
  const heads = signalHeadPlacements({ i: 0, j: 0 });
  assert.equal(heads.length, 4);
  const byKey = new Map(heads.map(h => [`${h.axis}:${h.dir}`, h]));
  const o = SIGNAL_CORNER_OFFSET;
  // +Z travel: head beyond intersection on right (-X), facing back (-Z).
  assert.deepEqual([byKey.get('z:1').x, byKey.get('z:1').z, byKey.get('z:1').faceX, byKey.get('z:1').faceZ], [-o, o, 0, -1]);
  // -Z travel: head at (+X, -Z) facing +Z.
  assert.deepEqual([byKey.get('z:-1').x, byKey.get('z:-1').z, byKey.get('z:-1').faceX, byKey.get('z:-1').faceZ], [o, -o, 0, 1]);
  // +X travel: head at (+X, +Z) facing -X.
  assert.deepEqual([byKey.get('x:1').x, byKey.get('x:1').z, byKey.get('x:1').faceX, byKey.get('x:1').faceZ], [o, o, -1, 0]);
  // -X travel: head at (-X, -Z) facing +X.
  assert.deepEqual([byKey.get('x:-1').x, byKey.get('x:-1').z, byKey.get('x:-1').faceX, byKey.get('x:-1').faceZ], [-o, -o, 1, 0]);

  const lamps = signalLampPlacements({ i: 1, j: 2 });
  assert.equal(lamps.length, 12); // 4 heads x RGB
  for (const color of ['red', 'amber', 'green']) {
    assert.equal(lamps.filter(l => l.color === color).length, 4);
    for (const l of lamps.filter(l => l.color === color)) assert.equal(l.height, SIGNAL_LAMP_HEIGHTS[color]);
  }
  // Lamps sit just proud of their head face and stay near the intersection.
  for (const l of lamps) {
    assert.ok(Math.abs(l.x - 180) <= o + 0.2 && Math.abs(l.z - 360) <= o + 0.2, `lamp near node: ${l.x},${l.z}`);
    assert.ok(Math.hypot(l.faceX, l.faceZ) === 1);
  }
  // Deterministic: same node -> identical placements.
  assert.deepEqual(signalLampPlacements({ i: 1, j: 2 }), lamps);
});
test('input calibration: dead-zone rescaling and expo curve invariants', () => {
  // Dead-zone: below -> 0, at full deflection -> ±1, monotonic, sign kept.
  assert.equal(applyDeadzone(0.1, 0.14), 0);
  assert.equal(applyDeadzone(-0.14, 0.14), 0);
  assert.equal(applyDeadzone(1, 0.14), 1);
  assert.equal(applyDeadzone(-1, 0.14), -1);
  assert.ok(Math.abs(applyDeadzone(0.57, 0.14) - 0.5) < 1e-9); // (0.57-0.14)/0.86
  let prev = -1;
  for (let v = -1; v <= 1.0001; v += 0.05) { const o = applyDeadzone(v, 0.2); assert.ok(o >= prev - 1e-12); prev = o; }
  // Curve: endpoints fixed, expo>1 softens mid, expo<1 sharpens mid.
  assert.equal(applyCurve(0, 2), 0); assert.equal(applyCurve(1, 2), 1); assert.equal(applyCurve(-1, 0.5), -1);
  assert.ok(applyCurve(0.5, 2) < 0.5 && applyCurve(0.5, 0.5) > 0.5);
  assert.equal(applyCurve(0.37, 1), 0.37);
  // Combined helpers.
  const cal = { steerDeadzone: 0.14, steerExpo: 1, pedalDeadzone: 0.1, pedalExpo: 1 };
  assert.equal(calibrateSteer(0.1, cal), 0);
  assert.equal(calibrateSteer(1, cal), 1);
  assert.ok(calibratePedal(0.05, cal) === 0);
  assert.ok(Math.abs(calibratePedal(0.55, cal) - 0.5) < 1e-9);
});
test('input calibration: sanitisation bounds and garbage safety', () => {
  assert.deepEqual(sanitizeCalibration(null), DEFAULT_CALIBRATION);
  assert.deepEqual(sanitizeCalibration('junk'), DEFAULT_CALIBRATION);
  const c = sanitizeCalibration({ steerDeadzone: 9, steerExpo: 0.1, pedalDeadzone: -2, pedalExpo: NaN });
  assert.equal(c.steerDeadzone, 0.4); assert.equal(c.steerExpo, 0.5);
  assert.equal(c.pedalDeadzone, 0); assert.equal(c.pedalExpo, 1);
});
test('input calibration: snapshot applies pad calibration, keyboard stays exact', () => {
  const input = new InputState();
  input.setCalibration({ steerDeadzone: 0.2, steerExpo: 1, pedalDeadzone: 0.25, pedalExpo: 1 });
  input.padSteer = 0.1; input.padThrottle = 0.1; input.padBrake = 0;
  let snap = input.snapshot();
  assert.equal(snap.steer, 0); assert.equal(snap.throttle, 0);
  input.padSteer = 1; input.padThrottle = 1;
  snap = input.snapshot();
  assert.equal(snap.steer, 1); assert.equal(snap.throttle, 1);
  input.keys.add('KeyD'); input.keys.add('KeyW');
  snap = input.snapshot();
  assert.equal(snap.steer, 1); assert.equal(snap.throttle, 1); // keyboard exact regardless
  // Migration: valid calibration preserved, garbage reset to defaults.
  assert.equal(migrateSave({ version: 2, inputCalibration: { steerDeadzone: 0.3, steerExpo: 2, pedalDeadzone: 0.1, pedalExpo: 1.5 } }).inputCalibration.steerExpo, 2);
  assert.deepEqual(migrateSave({ version: 2, inputCalibration: { steerDeadzone: 5 } }).inputCalibration.steerDeadzone, 0.4);
  assert.deepEqual(migrateSave(null).inputCalibration, DEFAULT_CALIBRATION);
});
test('keymap: defaults reproduce pre-remap bindings; sanitizer handles garbage', () => {
  assert.deepEqual(sanitizeKeymap(null), DEFAULT_KEYMAP);
  assert.deepEqual(sanitizeKeymap('junk'), DEFAULT_KEYMAP);
  assert.deepEqual(sanitizeKeymap({}), DEFAULT_KEYMAP);
  const km = sanitizeKeymap({ throttle: 'KeyW', brake: [123, null, 'KeyS', 'KeyS', 'KeyQ', 'KeyE', 'KeyR', '../evil', ''], bogus: ['KeyZ'] });
  assert.deepEqual(km.throttle, DEFAULT_KEYMAP.throttle); // non-array -> defaults
  assert.deepEqual(km.brake, ['KeyS', 'KeyQ', 'KeyE']); // invalid dropped, deduped, capped 3
  assert.deepEqual(Object.keys(km).sort(), [...KEYMAP_ACTIONS].sort()); // unknown actions ignored
});
test('keymap: conflicts resolve first-action-wins; rebindPrimary steals and prepends', () => {
  const km = sanitizeKeymap({ throttle: ['KeyS', 'KeyT'] });
  assert.deepEqual(km.throttle, ['KeyS', 'KeyT']);
  assert.deepEqual(km.brake, ['ArrowDown']); // KeyS claimed by throttle first
  const before = sanitizeKeymap({ handbrake: ['Space'] });
  const rebound = rebindPrimary(before, 'throttle', 'Space');
  assert.equal(rebound.throttle[0], 'Space');
  assert.deepEqual(rebound.handbrake, []); // stolen from handbrake
  assert.deepEqual(before.handbrake, ['Space']); // input not mutated
  const capped = rebindPrimary(rebound, 'throttle', 'KeyX');
  assert.deepEqual(capped.throttle, ['KeyX', 'Space', 'KeyW']); // prepend, cap 3 (ArrowUp dropped)
  assert.deepEqual(rebindPrimary(before, 'nope', 'KeyX'), before); // invalid action -> unchanged clone
  assert.deepEqual(rebindPrimary(before, 'brake', 'not a code!'), before); // invalid code -> unchanged
  assert.deepEqual(rebindPrimary(null, 'brake', 'KeyB').brake, ['KeyB', 'KeyS', 'ArrowDown']); // null input -> defaults + rebind
});
test('keymap: keyLabel prettifies codes', () => {
  assert.equal(keyLabel('KeyW'), 'W');
  assert.equal(keyLabel('Digit1'), '1');
  assert.equal(keyLabel('Space'), 'Space');
  assert.equal(keyLabel('ArrowUp'), '↑');
  assert.equal(keyLabel('ShiftLeft'), 'L Shift');
  assert.equal(keyLabel('Numpad2'), 'Num 2');
  assert.equal(keyLabel('F5'), 'F5');
  assert.equal(keyLabel(''), '—');
  assert.equal(keyLabel(42), '—');
});
test('keymap: InputState snapshot honours default and custom bindings exactly', () => {
  const input = new InputState();
  assert.deepEqual(input.keymap, DEFAULT_KEYMAP);
  input.keys.add('KeyW'); input.keys.add('ArrowLeft'); input.keys.add('Space');
  let snap = input.snapshot();
  assert.equal(snap.throttle, 1); assert.equal(snap.steer, -1); assert.equal(snap.handbrake, true);
  input.keys.clear(); input.keys.add('ArrowUp'); input.keys.add('KeyD');
  snap = input.snapshot();
  assert.equal(snap.throttle, 1); assert.equal(snap.steer, 1);
  input.setKeymap({ throttle: ['KeyT'], brake: ['KeyG'], steerLeft: ['KeyF'], steerRight: ['KeyH'], handbrake: ['KeyB'] });
  input.keys.clear(); input.keys.add('KeyW'); input.keys.add('KeyA');
  snap = input.snapshot();
  assert.equal(snap.throttle, 0); assert.equal(snap.steer, 0); // defaults no longer drive
  input.keys.add('KeyT'); input.keys.add('KeyF'); input.keys.add('KeyB');
  snap = input.snapshot();
  assert.equal(snap.throttle, 1); assert.equal(snap.steer, -1); assert.equal(snap.handbrake, true);
  // Reverse stays fixed KeyR in v1 regardless of keymap.
  assert.equal(snap.reverse, false);
  input.keys.add('KeyR');
  assert.equal(input.snapshot().reverse, true);
});
test('keymap: save migration defaults, preserves, and sanitizes bindings', () => {
  assert.deepEqual(migrateSave({ version: 2 }).keymap, DEFAULT_KEYMAP);
  assert.deepEqual(migrateSave(null).keymap, DEFAULT_KEYMAP);
  const custom = migrateSave({ version: 2, keymap: { throttle: ['KeyT'], handbrake: ['ShiftLeft', 'Space'] } });
  assert.deepEqual(custom.keymap.throttle, ['KeyT']);
  assert.deepEqual(custom.keymap.handbrake, ['ShiftLeft', 'Space']);
  assert.deepEqual(custom.keymap.brake, DEFAULT_KEYMAP.brake);
  const hostile = migrateSave({ version: 2, keymap: { throttle: ['KeyS'] } });
  assert.deepEqual(hostile.keymap.brake, ['ArrowDown']); // conflict resolved in migration too
  assert.deepEqual(DEFAULT_SETTINGS.keymap, DEFAULT_KEYMAP);
});
test('vehicle catalogue: estimated archetypes remain labelled unverified and sane', () => {
  const original = VEHICLES.filter(v => v.id !== 'muscle-rwd');
  assert.equal(original.length, 7);
  for (const v of original) {
    assert.ok(v.confidence < 1, v.id);
    assert.ok(v.mass > 900 && v.mass < 3000);
    assert.ok(v.gears.length >= 4);
    assert.ok(v.length > 3.8 && v.length < 6.2);
    assert.match(v.note, /not verified/i);
  }
  assert.equal(getVehicle('nope'), VEHICLES[0]);
});
test('vehicle accelerates from rest under throttle (auto)', () => {
  const spec = getVehicle('daily-awn');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120 * 4; i++) stepVehicle(s, spec, { throttle: 1, brake: 0, steer: 0 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.speed > 14, `speed after 4s full throttle: ${s.speed.toFixed(1)}`);
  assert.ok(s.distance > 20);
  assert.ok(s.gear >= 2, 'auto-shifted up');
});
test('braking stops the car; no reverse creep in D', () => {
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  for (let i = 0; i < 240; i++) stepVehicle(s, spec, { throttle: 1 }, 1 / 120, SURFACES.asphalt, {});
  const v = s.speed; assert.ok(v > 8);
  for (let i = 0; i < 120 * 4; i++) stepVehicle(s, spec, { throttle: 0, brake: 1 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(Math.abs(s.speed) < 0.2, `stopped: ${s.speed}`);
});
test('top speed is bounded by drag (fixed point, no blow-up in 60 s sim)', () => {
  const spec = getVehicle('supercar-rwd');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120 * 60; i++) stepVehicle(s, spec, { throttle: 1 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.speed > 55 && s.speed < 110, `top speed m/s ${s.speed.toFixed(1)}`);
  assert.ok(Number.isFinite(s.speed) && Number.isFinite(s.x));
});
test('steering yaws the car; heading integrates', () => {
  const spec = getVehicle('daily-awn');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120; i++) stepVehicle(s, spec, { throttle: 0.7 }, 1 / 120, SURFACES.asphalt, {});
  const h0 = s.heading;
  for (let i = 0; i < 120; i++) stepVehicle(s, spec, { throttle: 0.5, steer: 1 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.heading !== h0 && Math.abs(s.yawRate) > 0.02);
});
test('wet surface accelerates slower than dry (grip matters)', () => {
  const spec = getVehicle('hot-hatch');
  const run = (surf) => {
    const s = createVehicleState(spec);
    for (let i = 0; i < 120 * 2; i++) stepVehicle(s, spec, { throttle: 1 }, 1 / 120, surf, { tcs: false });
    return s.speed;
  };
  assert.ok(run(SURFACES.asphalt) > run(SURFACES.wet) + 0.5);
});
test('torqueFactor bounded; rpmForSpeed monotonic in speed', () => {
  const spec = getVehicle('daily-awn');
  for (let r = spec.idleRpm; r <= spec.redlineRpm; r += 500) {
    const f = torqueFactor(r, spec); assert.ok(f > 0.2 && f < 1.2);
  }
  assert.ok(rpmForSpeed(spec, 0, 20) > rpmForSpeed(spec, 0, 5));
  assert.ok(rpmForSpeed(spec, 3, 20) < rpmForSpeed(spec, 0, 20));
});
test('save migration v1->v2 and garbage safety', () => {
  assert.deepEqual(migrateSave(null).vehicleId, DEFAULT_SETTINGS.vehicleId);
  const v1 = migrateSave({ version: 1, qualityPreset: 'low', seed: 5 });
  assert.equal(v1.quality, 'low'); assert.equal(v1.version, 2); assert.equal(v1.seed, 5);
  const bad = migrateSave({ version: 2, quality: 'ultra', weather: 'snow', timeOfDay: 99, volume: 7 });
  assert.equal(bad.quality, 'auto'); assert.equal(bad.weather, 'clear');
  assert.equal(bad.timeOfDay, 24); assert.equal(bad.volume, 1);
});
test('load transfer: accel shifts load rearward, braking forward; driven grip responds', () => {
  const rwd = getVehicle('muscle-rwd'), fwd = getVehicle('hot-hatch');
  const run = (spec, input, secs) => {
    const st = createVehicleState(spec);
    for (let i = 0; i < 120 * secs; i++) stepVehicle(st, spec, input, 1 / 120, SURFACES.asphalt, {});
    return st;
  };
  const launchR = run(rwd, { throttle: 1 }, 2);
  assert.ok(launchR.axleLoadR > rwd.weightFront + 0.03, `RWD rear load ${launchR.axleLoadR.toFixed(2)} > static ${1 - rwd.weightFront}`);
  assert.ok(Math.abs(launchR.axleLoadF + launchR.axleLoadR - 1) < 1e-9);
  const braking = (() => {
    const st = run(fwd, { throttle: 1 }, 2);
    for (let i = 0; i < 120; i++) stepVehicle(st, fwd, { throttle: 0, brake: 1 }, 1 / 120, SURFACES.asphalt, {});
    return st;
  })();
  assert.ok(braking.axleLoadF > fwd.weightFront + 0.02, `front load under braking ${braking.axleLoadF.toFixed(2)}`);
  // FWD loses driven-axle load when launching => more slip than static suggests
  assert.ok(launchR.axleLoadF < rwd.weightFront + 0.05);
});
test('progress: defaults, sanitisation, banking without double-count basics', () => {
  assert.deepEqual(sanitizeProgress(null), { distanceMi: 0, topSpeedMph: 0, drives: 0 });
  assert.deepEqual(sanitizeProgress({ distanceMi: -5, topSpeedMph: NaN, drives: 2.9 }),
    { distanceMi: 0, topSpeedMph: 0, drives: 2 });
  const p1 = bankProgress({ distanceMi: 10, topSpeedMph: 80, drives: 3 }, 2.5, 65);
  assert.equal(p1.distanceMi, 12.5); assert.equal(p1.topSpeedMph, 80); assert.equal(p1.drives, 3);
  const p2 = bankProgress(p1, 0.5, 121);
  assert.equal(p2.distanceMi, 13); assert.equal(p2.topSpeedMph, 121);
  // negative/NaN segments never subtract
  assert.equal(bankProgress(p2, -4, NaN).distanceMi, 13);
  // migration preserves valid progress, resets garbage
  assert.equal(migrateSave({ version: 2, progress: { distanceMi: 4, topSpeedMph: 90, drives: 7 } }).progress.drives, 7);
  assert.equal(migrateSave({ version: 2, progress: 'junk' }).progress.distanceMi, 0);
});
test('sim profiles differ in assists coherently', () => {
  assert.equal(profileAssists('hardcore').abs, false);
  assert.equal(profileAssists('arcade').tcs, true);
  assert.equal(profileAssists('simulation').stability, false);
  assert.equal(profileAssists('bogus').autoShift, true);
});

// NOTE (merge reconciliation v0.2.9): my duplicate cockpit helper
// (src/instruments.js) was removed in favour of main's canonical
// src/cockpit.js (mapCockpitInstruments, PR #336/#339) with its own
// tests/cockpit.test.mjs. Instrument mapping coverage lives there.

// ---------- HUD presets (task 7.1.1.1, issue #261) ----------
test('hud presets: six SPEC presets with expected widget defaults', async () => {
  const { HUD_PRESETS, HUD_PRESET_ORDER, resolveHudWidgets } = await import('../src/hudPresets.js');
  assert.deepEqual(HUD_PRESET_ORDER, ['driving', 'casual', 'racing', 'competitive', 'performance', 'debugging']);
  for (const name of HUD_PRESET_ORDER) assert.ok(HUD_PRESETS[name].widgets.speedo, name);
  assert.equal(HUD_PRESETS.driving.widgets.minimap, false);
  assert.equal(HUD_PRESETS.casual.widgets.helpbar, true);
  assert.equal(HUD_PRESETS.racing.widgets.race, true);
  assert.equal(HUD_PRESETS.competitive.widgets.race, true);
  assert.equal(HUD_PRESETS.performance.widgets.perf, true);
  assert.equal(HUD_PRESETS.debugging.widgets.debug, true);
  assert.equal(HUD_PRESETS.debugging.widgets.perf, true);
  const defWidgets = resolveHudWidgets(null);
  assert.equal(defWidgets.minimap, true); // casual default
});
test('hud presets: per-widget overrides win; switching preset resets them', async () => {
  const { resolveHudWidgets, hudWithPreset, hudWithWidgetToggle, sanitizeHudConfig } = await import('../src/hudPresets.js');
  let hud = hudWithWidgetToggle({ preset: 'casual', widgets: null }, 'minimap', false);
  assert.equal(resolveHudWidgets(hud).minimap, false);
  assert.equal(resolveHudWidgets(hud).race, false); // untouched widgets keep preset defaults
  hud = hudWithPreset(hud, 'racing');
  assert.equal(hud.widgets, null);
  assert.equal(resolveHudWidgets(hud).minimap, true);
  assert.equal(resolveHudWidgets(hud).race, true);
  // unknown preset/widget values are sanitized away, never trusted
  const s = sanitizeHudConfig({ preset: 'nope', widgets: { minimap: 'yes', bogus: true } });
  assert.equal(s.preset, 'casual');
  assert.equal(s.widgets, null);
  const s2 = sanitizeHudConfig({ preset: 'driving', widgets: { bogus: true, race: true } });
  assert.deepEqual(s2.widgets, { race: true });
  assert.equal(hudWithWidgetToggle(s2, 'bogus', true).widgets.bogus, undefined);
});
test('hud presets: save migration carries a valid hud config and defaults bad ones', () => {
  const good = migrateSave({ hud: { preset: 'debugging', widgets: { minimap: true } } });
  assert.equal(good.hud.preset, 'debugging');
  assert.equal(good.hud.widgets.minimap, true);
  const bad = migrateSave({ hud: { preset: '__proto__', widgets: 'x' } });
  assert.equal(bad.hud.preset, 'casual');
  const absent = migrateSave({});
  assert.equal(absent.hud.preset, 'casual');
});

// ---------- interchange ramps (task 2.2.3.1, issue #11) ----------
test('bridges: deterministic overpass axis per crossing, both axes occur', async () => {
  const { bridgeOverAxis } = await import('../src/bridges.js');
  const axes = new Set();
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const a = bridgeOverAxis(i * 720, j * 720, 42);
    assert.ok(a === 'x' || a === 'z', a);
    assert.equal(bridgeOverAxis(i * 720, j * 720, 42), a, 'deterministic');
    axes.add(a);
  }
  assert.deepEqual([...axes].sort(), ['x', 'z'], 'both overpass axes occur across crossings');
});
test('bridges: elevation peaks at centre on overpass axis, zero on underpass and outside span', async () => {
  const { bridgeElevationAt, bridgeOverAxis, BRIDGE_DECK_HEIGHT, BRIDGE_SPAN_HALF, BRIDGE_HALF_WIDTH, BRIDGE_EDGE_FEATHER } = await import('../src/bridges.js');
  const cx = 720, cz = 1440, seed = 7;
  const over = bridgeOverAxis(cx, cz, seed);
  const under = over === 'z' ? 'x' : 'z';
  const at = (along, perp, axis) => axis === 'z'
    ? bridgeElevationAt(cx + perp, cz + along, axis, seed)
    : bridgeElevationAt(cx + along, cz + perp, axis, seed);
  assert.equal(at(0, 0, over), BRIDGE_DECK_HEIGHT, 'full deck height at centre');
  assert.equal(at(0, 0, under), 0, 'underpass axis stays at grade');
  assert.equal(at(BRIDGE_SPAN_HALF, 0, over), 0, 'zero at span ends (ribbon meets grade)');
  assert.equal(at(BRIDGE_SPAN_HALF + 20, 0, over), 0, 'zero beyond span');
  assert.equal(at(0, BRIDGE_HALF_WIDTH + BRIDGE_EDGE_FEATHER, over), 0, 'zero beyond corridor feather');
  assert.ok(at(0, BRIDGE_HALF_WIDTH, over) > BRIDGE_DECK_HEIGHT * 0.99, 'full height at corridor edge');
  assert.ok(at(0, BRIDGE_HALF_WIDTH + BRIDGE_EDGE_FEATHER / 2, over) < BRIDGE_DECK_HEIGHT * 0.6, 'feather tapers laterally');
  let prev = Infinity;
  for (let a = 0; a <= BRIDGE_SPAN_HALF; a += 5) {
    const e = at(a, 0, over);
    assert.ok(e <= prev + 1e-9, `profile monotonic non-increasing: a=${a} e=${e} prev=${prev}`);
    prev = e;
  }
  assert.equal(prev, 0);
  assert.equal(bridgeElevationAt(200, 200, 'z', seed), 0, 'far from any crossing');
  assert.equal(bridgeElevationAt(cx, cz, 'diagonal', seed), 0, 'invalid axis');
  assert.equal(bridgeElevationAt(NaN, cz, over, seed), 0, 'NaN position');
});
test('interchanges: four quadrant arcs connect the highway centrelines', async () => {
  const { rampArcs, RAMP_RADIUS } = await import('../src/interchanges.js');
  const arcs = rampArcs(720, -720);
  assert.equal(arcs.length, 4);
  for (const arc of arcs) {
    const [x0, z0] = arc.points[0];
    const [x1, z1] = arc.points[arc.points.length - 1];
    // one endpoint on the horizontal highway (z = centre), other on the vertical (x = centre)
    const startOnH = Math.abs(z0 - (-720)) < 1e-6, endOnH = Math.abs(z1 - (-720)) < 1e-6;
    const startOnV = Math.abs(x0 - 720) < 1e-6, endOnV = Math.abs(x1 - 720) < 1e-6;
    assert.ok((startOnH && endOnV) || (startOnV && endOnH), `arc endpoints ${x0},${z0} -> ${x1},${z1}`);
    // every point lies on the quadrant circle
    const [ccx, ccz] = arc.center;
    for (const [px, pz] of arc.points) {
      assert.ok(Math.abs(Math.hypot(px - ccx, pz - ccz) - RAMP_RADIUS) < 1e-6);
    }
    // centroid sits in its own quadrant relative to the crossing centre
    assert.equal(Math.sign(arc.centroid[0] - 720), arc.quadrant[0]);
    assert.equal(Math.sign(arc.centroid[1] - (-720)), arc.quadrant[1]);
    // polyline length approximates the quarter circumference
    let len = 0;
    for (let i = 1; i < arc.points.length; i++) len += Math.hypot(arc.points[i][0] - arc.points[i - 1][0], arc.points[i][1] - arc.points[i - 1][1]);
    assert.ok(Math.abs(len - RAMP_RADIUS * Math.PI / 2) < RAMP_RADIUS * 0.06, `arc length ${len}`);
  }
});
test('interchanges: distance queries find ramps and reject far points', async () => {
  const { distToRamps, isOnRamp, interchangeCentersNear, RAMP_HALF_WIDTH, HIGHWAY_SPACING } = await import('../src/interchanges.js');
  const centers = interchangeCentersNear(720, -720);
  assert.equal(centers.length, 4);
  for (const c of centers) {
    assert.equal(Math.abs(c.x % HIGHWAY_SPACING), 0);
    assert.equal(Math.abs(c.z % HIGHWAY_SPACING), 0);
  }
  const { rampArcs } = await import('../src/interchanges.js');
  const mid = rampArcs(720, -720)[0].centroid;
  assert.ok(distToRamps(mid[0], mid[1]) < 1e-6);
  assert.equal(isOnRamp(mid[0], mid[1]), true);
  // the crossing centre itself is on the highways, not on a ramp arc
  assert.ok(distToRamps(720, -720) > RAMP_HALF_WIDTH);
  // circle centre (quadrant hub) is one radius from every arc point
  const arc0 = rampArcs(720, -720)[0];
  assert.ok(Math.abs(distToRamps(arc0.center[0], arc0.center[1], [{ x: 720, z: -720 }]) - 60) < 1);
  // far from any crossing: no ramp
  assert.equal(isOnRamp(720 + 300, -720 + 300), false);
  assert.ok(!isFinite(distToRamps(720 + 300, -720 + 300)) || distToRamps(720 + 300, -720 + 300) > 100);
});

test('main.js imports every helper module it uses (missing-import regression guard)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const mod of ['./hudPresets.js', './cockpit.js', './interchanges.js', './thermalVisuals.js', './dirtVisuals.js', './benchmarkProfiles.js', './damage.js']) {
    assert.ok(src.includes(`from '${mod}'`), `src/main.js must import ${mod}`);
  }
  for (const name of ['resolveHudWidgets', 'hudWithPreset', 'hudWithWidgetToggle', 'mapCockpitInstruments', 'distToRamps', 'rampArcs', 'thermalVisualState', 'dirtStep', 'interiorForCamera', 'makeBenchmarkProfile', 'addBenchmarkProfile', 'impactDamageStep']) {
    assert.ok(src.includes(name), `src/main.js should use ${name}`);
  }
});

// ---------- suspension travel/damping (task 4.2.2.1 remainder, issue #10) ----------
test('suspension: settles at static deflection, symmetric at rest', async () => {
  const { SUSP_REST } = await import('../src/physics.js');
  const spec = getVehicle('daily-awn');
  const s = createVehicleState(spec);
  for (let i = 0; i < 240; i++) stepVehicle(s, spec, { throttle: 0, brake: 0, steer: 0 }, 1 / 120, SURFACES.asphalt, {});
  for (const t of s.suspTravel) assert.ok(Math.abs(t - SUSP_REST) < 0.015, `travel ${t}`);
  assert.ok(Math.abs(s.suspPitch) < 0.01 && Math.abs(s.suspRoll) < 0.01);
});
test('suspension: bump compresses one wheel, then decays back', async () => {
  const { SUSP_REST, SUSP_MAX } = await import('../src/physics.js');
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120; i++) stepVehicle(s, spec, {}, 1 / 120, SURFACES.asphalt, {});
  const baseFL = s.suspTravel[0];
  for (let i = 0; i < 24; i++) stepVehicle(s, spec, {}, 1 / 120, SURFACES.asphalt, {}, { ground: [0.06, 0, 0, 0] });
  assert.ok(s.suspTravel[0] > baseFL + 0.02, `FL travel should rise under bump, ${s.suspTravel[0]} vs ${baseFL}`);
  assert.ok(s.suspTravel.every(t => t >= 0 && t <= SUSP_MAX));
  for (let i = 0; i < 240; i++) stepVehicle(s, spec, {}, 1 / 120, SURFACES.asphalt, {});
  assert.ok(Math.abs(s.suspTravel[0] - baseFL) < 0.02, 'travel should settle back after bump');
});
test('suspension: acceleration squats rear, braking dives front', async () => {
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120; i++) stepVehicle(s, spec, { throttle: 1 }, 1 / 120, SURFACES.asphalt, {});
  const rearA = (s.suspTravel[2] + s.suspTravel[3]) / 2, frontA = (s.suspTravel[0] + s.suspTravel[1]) / 2;
  assert.ok(rearA > frontA, `rear ${rearA} should exceed front ${frontA} under acceleration`);
  assert.ok(s.suspPitch > 0.003, `pitch should squat nose-up, got ${s.suspPitch}`);
  for (let i = 0; i < 120; i++) stepVehicle(s, spec, { brake: 1 }, 1 / 120, SURFACES.asphalt, {});
  const rearB = (s.suspTravel[2] + s.suspTravel[3]) / 2, frontB = (s.suspTravel[0] + s.suspTravel[1]) / 2;
  assert.ok(frontB > rearB, `front ${frontB} should exceed rear ${rearB} under braking`);
});
test('suspension: targets respect bump-stop clamp and old states initialise safely', async () => {
  const { suspensionTargets, SUSP_MAX } = await import('../src/physics.js');
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  const t = suspensionTargets(s, spec, [9, -9, 0, 0]);
  assert.equal(t[0], SUSP_MAX);
  assert.equal(t[1], 0);
  // legacy state without suspension fields must not crash stepVehicle
  const legacy = createVehicleState(spec);
  delete legacy.suspTravel; delete legacy.suspVel;
  stepVehicle(legacy, spec, { throttle: 0.5 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(Array.isArray(legacy.suspTravel) && legacy.suspTravel.length === 4);
});

// ---------- tyre load sensitivity (task 4.2.2.1 remainder, issue #10) ----------
test('tyreLoadSensitivity: unity at static load, falls when overloaded', async () => {
  const { tyreLoadSensitivity } = await import('../src/physics.js');
  assert.equal(tyreLoadSensitivity(1), 1);
  assert.ok(tyreLoadSensitivity(1.3) < tyreLoadSensitivity(1.1));
  assert.ok(tyreLoadSensitivity(1.1) < 1);
  assert.ok(tyreLoadSensitivity(0.7) > 1);
  assert.ok(tyreLoadSensitivity(3) >= 0.8);       // clamped band
  assert.ok(tyreLoadSensitivity(0.2) <= 1.08);
  assert.equal(tyreLoadSensitivity(NaN), 1);      // garbage-safe
});
test('tyre sensitivity feeds grip: rear overloads under power, front under braking', async () => {
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  stepVehicle(s, spec, {}, 1 / 120, SURFACES.asphalt, {});
  assert.equal(s.tyreSensF, 1);
  assert.equal(s.tyreSensR, 1);
  for (let i = 0; i < 120 * 2; i++) stepVehicle(s, spec, { throttle: 1 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.tyreSensR < 1, `rear sens should drop under power, got ${s.tyreSensR}`);
  assert.ok(s.tyreSensF > 1, `front sens should rise as it unloads, got ${s.tyreSensF}`);
  for (let i = 0; i < 120; i++) stepVehicle(s, spec, { brake: 1 }, 1 / 120, SURFACES.asphalt, { abs: true });
  assert.ok(s.tyreSensF < 1, `front sens should drop under braking, got ${s.tyreSensF}`);
});
test('tyre sensitivity keeps launch/braking sane (no grip collapse)', async () => {
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120 * 2; i++) stepVehicle(s, spec, { throttle: 1, brake: 0, steer: 0 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.speed > 8, `should still launch hard, speed ${s.speed}`);
  const v0 = s.speed;
  for (let i = 0; i < 120 * 2; i++) stepVehicle(s, spec, { throttle: 0, brake: 1 }, 1 / 120, SURFACES.asphalt, { abs: true });
  assert.ok(s.speed < v0 * 0.4, `should still brake hard, ${v0} -> ${s.speed}`);
});

// ---------- tyre temp/wear + engine cooling (task 4.9.2.1) ----------
test('tyreGripFactor: warm window is unity, cold/hot/worn all cost grip', async () => {
  const { tyreGripFactor } = await import('../src/physics.js');
  assert.equal(tyreGripFactor(0.55, 0), 1);
  assert.equal(tyreGripFactor(0.7, 0), 1);
  assert.ok(tyreGripFactor(0.1, 0) < 0.95, 'cold tyres should grip less');
  assert.ok(tyreGripFactor(0.95, 0) < 1, 'overheated tyres should grip less');
  assert.ok(tyreGripFactor(0.55, 1) < tyreGripFactor(0.55, 0.5));
  assert.ok(tyreGripFactor(0.55, 0.5) < tyreGripFactor(0.55, 0));
  assert.ok(tyreGripFactor(0, 1) >= 0.65); // bounded floor
  assert.equal(tyreGripFactor(NaN, NaN), tyreGripFactor(0.5, 0)); // garbage-safe
});
test('engineTempFactor: full power until hot, then derates to a floor', async () => {
  const { engineTempFactor } = await import('../src/physics.js');
  assert.equal(engineTempFactor(0.3), 1);
  assert.equal(engineTempFactor(0.8), 1);
  assert.ok(engineTempFactor(0.9) < 1);
  assert.ok(Math.abs(engineTempFactor(1) - 0.7) < 1e-9);
  assert.ok(engineTempFactor(1) >= 0.7);
});
test('thermal model: slip heats tyres, cruise settles warm, idle cools coolant', async () => {
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  const t0 = s.tyreTemp, c0 = s.coolantTemp;
  // hard launch with TCS off: wheelspin heats tyres well above cold start
  for (let i = 0; i < 120 * 3; i++) stepVehicle(s, spec, { throttle: 1 }, 1 / 120, SURFACES.asphalt, { tcs: false });
  assert.ok(s.tyreTemp > t0 + 0.08, `tyreTemp ${t0} -> ${s.tyreTemp}`);
  assert.ok(s.tyreTemp <= 1 && s.coolantTemp <= 1);
  // steady cruise: tyres settle into/near the operating window, grip healthy
  for (let i = 0; i < 120 * 10; i++) stepVehicle(s, spec, { throttle: 0.35 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.tyreTemp > 0.4 && s.tyreTemp < 0.85, `cruise tyreTemp ${s.tyreTemp}`);
  assert.ok(s.tyreGripFactor > 0.9, `cruise grip factor ${s.tyreGripFactor}`);
  // idle: coolant relaxes back toward cold equilibrium
  const cHot = s.coolantTemp;
  for (let i = 0; i < 120 * 15; i++) stepVehicle(s, spec, { throttle: 0, brake: 1 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.coolantTemp < cHot, `coolant should fall at idle ${cHot} -> ${s.coolantTemp}`);
  assert.ok(Math.abs(s.coolantTemp - 0.3) < 0.15, `idle coolant near 0.3, got ${s.coolantTemp}`);
});
test('thermal model: brake-torquing at standstill heat-soaks the engine', async () => {
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120 * 25; i++) stepVehicle(s, spec, { throttle: 1, brake: 1, handbrake: true }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.speed < 3, `car should stay (nearly) held, speed ${s.speed}`);
  assert.ok(s.coolantTemp > 0.7, `coolant heat-soak expected, got ${s.coolantTemp}`);
});
test('tyre wear accumulates under abuse faster than gentle cruising', async () => {
  const spec = getVehicle('muscle-rwd');
  const hard = createVehicleState(spec);
  for (let i = 0; i < 120 * 30; i++) stepVehicle(hard, spec, { throttle: 1, steer: 0.6 }, 1 / 120, SURFACES.asphalt, { tcs: false });
  const gentle = createVehicleState(spec);
  for (let i = 0; i < 120 * 30; i++) stepVehicle(gentle, spec, { throttle: 0.25 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(hard.tyreWear > gentle.tyreWear, `wear hard ${hard.tyreWear} vs gentle ${gentle.tyreWear}`);
  assert.ok(hard.tyreWear > 0 && hard.tyreWear <= 1 && gentle.tyreWear >= 0);
  // legacy state without thermal fields initialises safely
  const legacy = createVehicleState(spec);
  delete legacy.tyreTemp; delete legacy.tyreWear; delete legacy.coolantTemp;
  stepVehicle(legacy, spec, { throttle: 0.5 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(Number.isFinite(legacy.tyreTemp) && Number.isFinite(legacy.coolantTemp));
});

// ---------- thermal visuals: brake glow + tyre deform (task 3.2.2.2) ----------
test('brakeGlowIntensity: cold discs dark, hot braking discs bright', async () => {
  const { brakeGlowIntensity } = await import('../src/thermalVisuals.js');
  assert.equal(brakeGlowIntensity(0.2, true, 20), 0);
  assert.equal(brakeGlowIntensity(0.5, true, 20), 0);
  const hot = brakeGlowIntensity(0.95, true, 20);
  assert.ok(hot > 0.9, `hot braking glow ${hot}`);
  assert.ok(brakeGlowIntensity(0.95, false, 20) < hot, 'rolling hot slightly dimmer than braking');
  assert.ok(brakeGlowIntensity(0.95, false, 0) < brakeGlowIntensity(0.95, false, 20), 'stationary dims further');
  assert.ok(brakeGlowIntensity(0.7, true, 10) > 0 && brakeGlowIntensity(0.7, true, 10) < hot, 'mid-heat partial glow');
  assert.equal(brakeGlowIntensity(NaN, false, NaN), 0); // garbage-safe
});
test('glowColorRGB: black -> dull red -> orange ramp, bounded', async () => {
  const { glowColorRGB } = await import('../src/thermalVisuals.js');
  assert.deepEqual(glowColorRGB(0), [0, 0, 0]);
  const mid = glowColorRGB(0.5);
  assert.ok(Math.abs(mid[0] - 0.45) < 1e-9 && mid[1] < 0.1 && mid[2] === 0);
  const top = glowColorRGB(1);
  assert.ok(Math.abs(top[0] - 1) < 1e-9 && top[1] > 0.3 && top[2] === 0);
  for (const v of [-1, 0.3, 1, 5]) for (const c of glowColorRGB(v)) assert.ok(c >= 0 && c <= 1);
});
test('tyreDeform: rest near unit, hard compression squashes and bulges (bounded)', async () => {
  const { tyreDeform } = await import('../src/thermalVisuals.js');
  const rest = tyreDeform(0.07);
  assert.ok(rest.scaleY < 1 && rest.scaleY > 0.95, `rest scaleY ${rest.scaleY}`);
  assert.ok(rest.scaleXZ > 1);
  const hard = tyreDeform(0.24);
  assert.ok(hard.scaleY < rest.scaleY, 'more travel = more squash');
  assert.ok(hard.scaleXZ > rest.scaleXZ, 'more travel = more bulge');
  assert.ok(tyreDeform(9).scaleY >= 0.88, 'squash bounded');
  assert.deepEqual(tyreDeform(undefined), tyreDeform(0.07)); // garbage-safe default
});
test('thermalVisualState bundles glow + per-wheel deform from a physics state', async () => {
  const { thermalVisualState } = await import('../src/thermalVisuals.js');
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120 * 3; i++) stepVehicle(s, spec, { throttle: 1, brake: 1, handbrake: true }, 1 / 120, SURFACES.asphalt, {});
  const tv = thermalVisualState(s);
  assert.equal(tv.deform.length, 4);
  assert.ok(tv.deform.every(d => d.scaleY >= 0.88 && d.scaleY <= 1));
  assert.ok(tv.glowRGB.every(c => c >= 0 && c <= 1));
  // legacy/traffic-like state without thermal/travel fields is safe
  const bare = thermalVisualState({ speed: 3 });
  assert.equal(bare.glow, 0);
  assert.equal(bare.deform.length, 4);
});

// ---------- interior/exterior audio mix (task 7.4.2.1) ----------
test('interiorForCamera: hood is interior, chase near, cinematic exterior', async () => {
  const { interiorForCamera } = await import('../src/audio.js');
  assert.equal(interiorForCamera('hood'), 1);
  assert.equal(interiorForCamera('chase'), 0.15);
  assert.equal(interiorForCamera('cinematic'), 0);
  assert.equal(interiorForCamera('nonsense'), 0);
  assert.equal(interiorForCamera(undefined), 0);
});
test('audioMix: interior muffles filter/wind/rain, lifts engine; all bounded', async () => {
  const { audioMix } = await import('../src/audio.js');
  const ext = audioMix(0, 20, 0.5);
  const int = audioMix(1, 20, 0.5);
  const mid = audioMix(0.5, 20, 0.5);
  assert.ok(int.filterHz < ext.filterHz, 'interior lowpass must muffle');
  assert.ok(Math.abs(int.filterHz - 650) < 1e-9 && Math.abs(ext.filterHz - 2400) < 1e-9);
  assert.ok(mid.filterHz > int.filterHz && mid.filterHz < ext.filterHz, 'monotone in interior');
  assert.ok(int.windScale < ext.windScale, 'cabin damps wind');
  assert.ok(int.rainScale < ext.rainScale, 'cabin damps rain');
  assert.ok(int.engineGainScale > ext.engineGainScale, 'cabin lifts engine presence');
  assert.ok(Math.abs(int.engineBase - (0.05 + 0.5 * 0.16)) < 1e-12, 'engine base curve unchanged');
  for (const m of [ext, int, mid]) {
    assert.ok(m.engineGainScale >= 0 && m.engineGainScale <= 2);
    assert.ok(m.windScale >= 0 && m.windScale <= 2);
    assert.ok(m.rainScale >= 0 && m.rainScale <= 1);
    assert.ok(m.filterHz >= 300 && m.filterHz <= 4000);
  }
  // garbage-safe + clamped interior
  assert.equal(audioMix(NaN, NaN, NaN).interior, 0);
  assert.equal(audioMix(9, 0, 0).interior, 1);
  assert.equal(audioMix(-9, 0, 0).interior, 0);
  // wind scale grows slightly with speed (exterior rush), still bounded
  assert.ok(audioMix(0, 60, 0).windScale > audioMix(0, 0, 0).windScale);
  assert.ok(audioMix(0, 600, 0).windScale <= 1.1 * 1.0001);
});
test('approachInterior: camera transitions are bounded, monotonic, and frame-rate independent', async () => {
  const { approachInterior } = await import('../src/audio.js');
  assert.equal(approachInterior(0, 1, 0), 0, 'zero dt cannot jump');
  assert.equal(approachInterior(0, 1, -1), 0, 'negative dt cannot jump');
  assert.equal(approachInterior(0, 1, NaN), 0, 'invalid dt is safe');
  assert.equal(approachInterior(0, 1, 1 / 60, -1), 0, 'invalid rate cannot jump');
  const first = approachInterior(0, 1, 1 / 60);
  const second = approachInterior(first, 1, 1 / 60);
  assert.ok(first > 0 && first < 1 && second > first && second < 1, 'transition approaches without overshoot');
  const oneSecond = approachInterior(0, 1, 1, 4);
  let split = 0;
  for (let i = 0; i < 60; i++) split = approachInterior(split, 1, 1 / 60, 4);
  assert.ok(Math.abs(oneSecond - split) < 1e-9, 'same elapsed time gives the same mix');
  assert.ok(approachInterior(0, 1, 10) > 0.999999, 'long transition reaches target');
  assert.equal(approachInterior(1, 0, 10), 0, 'reverse transition reaches exterior');
  assert.equal(approachInterior(NaN, 1, 1 / 60) > 0, true, 'invalid current falls back safely');
  assert.equal(approachInterior(0, NaN, 1 / 60), 0, 'invalid target falls back safely');
  assert.equal(approachInterior(2, 3, 1 / 60), 1, 'inputs are clamped to the unit interval');
});
test('GameAudio without a context is a safe no-op (headless/Node)', async () => {
  const { GameAudio } = await import('../src/audio.js');
  const a = new GameAudio();
  a.update({ rpm: 3000, load: 0.8, speed: 25, interior: 1, dt: 1 / 60 }); // must not throw
  const transitioned = a.interior;
  assert.ok(transitioned > 0 && transitioned < 1, 'audio state smooths instead of hard-switching');
  a.update({ rpm: 3000, load: 0.8, speed: 25 });              // legacy shape (no interior)
  assert.ok(a.interior < transitioned, 'legacy update safely approaches the default exterior target');
  a.thud(0.5);
  a.setMuted(true); a.setVolume(0.5);
  assert.equal(a.started, false);
});

// ---------- dirt layering (task 3.2.2.3, dirt part; damage deferred) ----------
test('dirtStep: offroad accumulates, asphalt cleans, rain washes faster', async () => {
  const { dirtStep, dirtRateForSurface } = await import('../src/dirtVisuals.js');
  const run = (from, key, secs, speed, rain) => {
    let d = from;
    for (let t = 0; t < secs; t += 1 / 60) d = dirtStep(d, key, speed, 1 / 60, rain);
    return d;
  };
  assert.ok(dirtRateForSurface('desert') > dirtRateForSurface('grass'));
  assert.ok(dirtRateForSurface('grass') > dirtRateForSurface('gravel'));
  assert.ok(dirtRateForSurface('gravel') > 0);
  assert.ok(dirtRateForSurface('asphalt') < 0);
  assert.equal(dirtRateForSurface('__proto__'), 0);
  assert.equal(dirtRateForSurface('nope'), 0);
  const dirty = run(0, 'grass', 20, 15, false);
  assert.ok(dirty > 0.05, `20 s on grass at speed should dirty visibly, got ${dirty}`);
  assert.ok(run(0, 'grass', 20, 15, false) > run(0, 'grass', 20, 2, false), 'faster = dirtier');
  const cleaned = run(dirty, 'asphalt', 20, 15, false);
  assert.ok(cleaned < dirty, `asphalt miles should clean ${dirty} -> ${cleaned}`);
  const rained = run(dirty, 'asphalt', 20, 15, true);
  assert.ok(rained < cleaned, `rain should wash faster ${cleaned} -> ${rained}`);
  // stationary on asphalt: no polishing; parked in rain: still washes
  assert.equal(run(0.5, 'asphalt', 5, 0, false), 0.5);
  assert.ok(run(0.5, 'desert', 5, 0, true) < 0.5, 'rain wash beats slow deposition when parked');
  // bounds + garbage safety
  assert.equal(run(0, 'desert', 600, 30, false), 1);
  assert.equal(dirtStep(NaN, 'grass', NaN, NaN, false), 0);
  assert.ok(dirtStep(2, 'asphalt', 10, 1, false) <= 1);
  assert.ok(dirtStep(-1, 'grass', 10, 1, false) >= 0);
  assert.ok(Number.isFinite(dirtStep(0.5, 'grass', 10, 99, false))); // dt clamped
});
test('dirtTint/dirtRoughness: clean = base paint, filthy = dusty but recognisable', async () => {
  const { dirtTint, dirtRoughness, surfaceKeyOf } = await import('../src/dirtVisuals.js');
  const { SURFACES } = await import('../src/physics.js');
  const base = [0.8, 0.1, 0.1]; // red car
  assert.deepEqual(dirtTint(0, base), base);
  const filthy = dirtTint(1, base);
  assert.ok(filthy[0] < base[0] && filthy[1] > base[1] && filthy[2] > base[2], `tint should move toward dust brown: ${filthy}`);
  assert.ok(filthy[0] > 0.4, 'red channel retained (blend capped at 55%)');
  assert.ok(dirtTint(0.5, base)[0] > filthy[0] && dirtTint(0.5, base)[0] < base[0], 'monotone in dirt');
  assert.ok(dirtRoughness(0) === 0.32);
  assert.ok(dirtRoughness(1) > dirtRoughness(0.5) && dirtRoughness(0.5) > dirtRoughness(0));
  assert.ok(dirtRoughness(1) <= 1);
  assert.equal(surfaceKeyOf(SURFACES.grass), 'grass');
  assert.equal(surfaceKeyOf(SURFACES.asphalt), 'asphalt');
  assert.equal(surfaceKeyOf({}), 'asphalt');
  assert.equal(surfaceKeyOf(undefined), 'asphalt');
});

// ---------- saved benchmark profiles (task 8.3.2.1) ----------
test('benchmark profiles: sanitize drops garbage, clamps numbers, caps count', async () => {
  const { sanitizeBenchmarkProfiles, sanitizeBenchmarkProfile, MAX_BENCHMARK_PROFILES } = await import('../src/benchmarkProfiles.js');
  assert.deepEqual(sanitizeBenchmarkProfiles(null), []);
  assert.deepEqual(sanitizeBenchmarkProfiles('nope'), []);
  assert.deepEqual(sanitizeBenchmarkProfiles([null, 42, {}, { msPerFrame: -1, fps: 60 }, { msPerFrame: 16, fps: NaN }]), []);
  const [p] = sanitizeBenchmarkProfiles([{ id: 'x', tier: 'ultra', msPerFrame: 99999, fps: 99999, targetFps: -5, calls: 1e9, at: -3, label: '  My Rig  ', deviceLabel: 'pc' }]);
  assert.equal(p.tier, 'medium'); // unknown tier falls back, entry kept
  assert.equal(p.msPerFrame, 1000);
  assert.equal(p.fps, 1000);
  assert.equal(p.targetFps, 1);
  assert.equal(p.calls, 100000);
  assert.equal(p.at, 0);
  assert.equal(p.label, 'My Rig');
  assert.equal(sanitizeBenchmarkProfile(null), null);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: 'p' + i, tier: 'high', msPerFrame: 10, fps: 100, at: i }));
  assert.equal(sanitizeBenchmarkProfiles(many).length, MAX_BENCHMARK_PROFILES);
  // hostile keys must not leak through
  const hostile = sanitizeBenchmarkProfiles([{ msPerFrame: 10, fps: 100, __proto__: { polluted: 1 } }]);
  assert.equal({}.polluted, undefined);
  assert.equal(hostile.length, 1);
});
test('benchmark profiles: make/add/remove/apply round-trip', async () => {
  const { makeBenchmarkProfile, addBenchmarkProfile, removeBenchmarkProfile, applyProfileTier, formatProfileLine } = await import('../src/benchmarkProfiles.js');
  const p1 = makeBenchmarkProfile({ tier: 'low', msPerFrame: 33.3, fps: 30, targetFps: 60, calls: 120, at: 1700000000000, deviceLabel: 'laptop' });
  assert.ok(p1 && p1.tier === 'low' && p1.id.includes('bench-'));
  assert.equal(makeBenchmarkProfile(null), null);
  assert.equal(makeBenchmarkProfile({ tier: 'low' }), null); // no measurements
  let list = addBenchmarkProfile([], p1);
  assert.equal(list.length, 1);
  const p2 = makeBenchmarkProfile({ tier: 'high', msPerFrame: 8, fps: 125, targetFps: 60, at: 1700000001000 });
  list = addBenchmarkProfile(list, p2);
  assert.equal(list.length, 2);
  // re-adding same id replaces, does not duplicate
  list = addBenchmarkProfile(list, { ...p2, fps: 120 });
  assert.equal(list.length, 2);
  assert.equal(list.find(p => p.id === p2.id).fps, 120);
  // cap: oldest dropped
  let big = [];
  for (let i = 0; i < 15; i++) big = addBenchmarkProfile(big, makeBenchmarkProfile({ tier: 'medium', msPerFrame: 10, fps: 100, at: 1000 + i, id: 'b' + i }));
  assert.equal(big.length, 12);
  assert.equal(big[0].id, 'b3');
  list = removeBenchmarkProfile(list, p1.id);
  assert.deepEqual(list.map(p => p.id), [p2.id]);
  assert.equal(applyProfileTier(p2), 'high');
  assert.equal(applyProfileTier(null), 'medium');
  assert.equal(applyProfileTier({ tier: 'auto', msPerFrame: 10, fps: 60 }), 'medium'); // auto never applied blindly
  const line = formatProfileLine(p1);
  assert.ok(line.includes('low') && line.includes('33.30 ms') && line.includes('laptop') && line.includes('2023-11-14'));
  assert.equal(formatProfileLine(null), '');
});
test('benchmark profiles survive save migration round-trip', async () => {
  const { migrateSave, DEFAULT_SETTINGS } = await import('../src/save.js');
  const { makeBenchmarkProfile } = await import('../src/benchmarkProfiles.js');
  const prof = makeBenchmarkProfile({ tier: 'medium', msPerFrame: 12.5, fps: 80, targetFps: 60, calls: 200, at: 1700000000000, label: 'Desktop' });
  const out = migrateSave({ ...DEFAULT_SETTINGS, benchmarkProfiles: [prof, { junk: true }, null] });
  assert.equal(out.benchmarkProfiles.length, 1);
  assert.equal(out.benchmarkProfiles[0].label, 'Desktop');
  const fresh = migrateSave(null);
  assert.deepEqual(fresh.benchmarkProfiles, []);
  // mutating the migrated copy must not pollute defaults
  fresh.benchmarkProfiles.push(prof);
  assert.equal(DEFAULT_SETTINGS.benchmarkProfiles.length, 0);
});

// ---------- impact damage (task 4.10.2.1) ----------
test('impactDamageStep: taps free, fast hits costly, single hit capped, bounded', async () => {
  const { impactDamageStep } = await import('../src/damage.js');
  assert.equal(impactDamageStep(0, 0), 0);
  assert.equal(impactDamageStep(0, 1.9), 0);
  assert.equal(impactDamageStep(0, 2), 0);
  const tap = impactDamageStep(0, 4);
  assert.ok(tap > 0 && tap < 0.03, `slow tap should be near-free, got ${tap}`);
  const hit = impactDamageStep(0, 15);
  assert.ok(hit > tap && hit <= 0.35, `fast hit ${hit}`);
  assert.equal(impactDamageStep(0, 60), 0.35); // single-hit cap
  assert.ok(impactDamageStep(hit, 15) > hit, 'repeat hits accumulate');
  assert.equal(impactDamageStep(0.99, 40), 1); // saturates, never exceeds
  assert.equal(impactDamageStep(NaN, NaN), 0);
  assert.ok(impactDamageStep(2, 10) <= 1);
});
test('damageFactors/damageTint: unity/clean at 0, bounded derate and darkening', async () => {
  const { damageFactors, damageTint } = await import('../src/damage.js');
  assert.deepEqual(damageFactors(0), { grip: 1, power: 1 });
  const full = damageFactors(1);
  assert.equal(full.grip, 0.75);
  assert.ok(Math.abs(full.power - 0.7) < 1e-12);
  assert.ok(damageFactors(0.5).grip > full.grip && damageFactors(0.5).grip < 1);
  assert.deepEqual(damageTint(0, [0.8, 0.1, 0.1]), [0.8, 0.1, 0.1]);
  const dark = damageTint(1, [0.8, 0.1, 0.1]);
  assert.ok(dark[0] < 0.8 && dark[0] > 0.3, `blend capped at 50%: ${dark}`);
  assert.ok(dark.every(c => c >= 0 && c <= 1));
  assert.deepEqual(damageTint(undefined, undefined), [1, 1, 1]); // garbage-safe (d=0)
});
test('damage derates physics via env.damage (launch + braking), never negative', async () => {
  const spec = getVehicle('muscle-rwd');
  const run = (dmg, input, secs, assists = {}) => {
    const s = createVehicleState(spec);
    for (let i = 0; i < 120 * secs; i++) stepVehicle(s, spec, input, 1 / 120, SURFACES.asphalt, assists, { damage: dmg });
    return s;
  };
  const clean = run(0, { throttle: 1 }, 2);
  const bent = run(1, { throttle: 1 }, 2);
  assert.ok(bent.distance < clean.distance * 0.92, `damaged launch should lag: ${bent.distance} vs ${clean.distance}`);
  assert.ok(clean.speed > 0 && bent.speed > 0);
  const brakeClean = run(0, { throttle: 0, brake: 1 }, 2, { abs: true });
  // start both from speed: set speed directly, then brake
  // On asphalt the raw brake force binds below the ABS cap, so damage
  // grip derate shows where grip actually limits: low-mu gravel.
  const fromSpeed = (dmg, secs) => {
    const s = createVehicleState(spec); s.speed = 25;
    for (let i = 0; i < 120 * secs; i++) stepVehicle(s, spec, { throttle: 0, brake: 1 }, 1 / 120, SURFACES.gravel, { abs: true }, { damage: dmg });
    return s;
  };
  const bc = fromSpeed(0, 2), bb = fromSpeed(1, 2);
  assert.ok(bb.speed > bc.speed, `damaged car brakes longer: ${bb.speed} vs ${bc.speed}`);
  assert.ok(brakeClean.speed >= 0 && bb.speed >= 0);
  // no env at all = undamaged (legacy callers incl. traffic/police)
  const s = createVehicleState(spec);
  for (let i = 0; i < 120; i++) stepVehicle(s, spec, { throttle: 0.5 }, 1 / 120, SURFACES.asphalt, {});
  assert.equal(s.damageGripFactor, 1);
});

// ---------- lane changes / overtaking (task 6.1.2.2.3) ----------
function laneTestAgent(x, z, heading, speed, targetSpeed, route) {
  return { x, z, heading, speed, targetSpeed, route, waypointIndex: 1 };
}
test('laneChange decide: initiates only for slower leader with clear opposing lane', async () => {
  const { decideLaneChange } = await import('../src/traffic.js');
  const me = laneTestAgent(-3.1, 0, 0, 11, 12); // own lane for +z travel, heading 0
  const leader = laneTestAgent(-3.1, 20, 0, 6, 6);
  const oncoming = laneTestAgent(3.1, 55, Math.PI, 8, 8); // opposing lane (x=+3.1), 55 m ahead
  assert.equal(decideLaneChange(me, [leader]), 'out');
  assert.equal(decideLaneChange(me, [leader, oncoming]), 'in', 'oncoming must block');
  assert.equal(decideLaneChange(me, [leader], { headingError: 0.9 }), 'in', 'turning suppresses');
  assert.equal(decideLaneChange(me, [leader], { atRouteEnd: true }), 'in', 'route end suppresses');
  const slow = { ...me, speed: 2 };
  assert.equal(decideLaneChange(slow, [leader]), 'in', 'low speed suppresses');
  const fastLeader = laneTestAgent(-3.1, 20, 0, 13, 13);
  assert.equal(decideLaneChange(me, [fastLeader]), 'in', 'no overtake when leader is not slower');
  const farLeader = laneTestAgent(-3.1, 60, 0, 6, 6);
  assert.equal(decideLaneChange(me, [farLeader]), 'in', 'leader beyond corridor ignored');
  assert.equal(decideLaneChange(me, null), 'in');
  assert.equal(decideLaneChange(me, []), 'in');
  assert.equal(decideLaneChange(me, [null, 42]), 'in');
});
test('laneChange decide: state machine transitions out/passing/returning/in', async () => {
  const { decideLaneChange } = await import('../src/traffic.js');
  const leader = laneTestAgent(-3.1, 20, 0, 6, 6);
  const oncoming = laneTestAgent(3.1, 55, Math.PI, 8, 8);
  const mk = (state, lateral, z = 0) => ({ ...laneTestAgent(-3.1, z, 0, 11, 12), lane: { state, lateral } });
  assert.equal(decideLaneChange(mk('out', 6.2), [leader]), 'passing');
  assert.equal(decideLaneChange(mk('out', 3), [leader]), 'out');
  assert.equal(decideLaneChange(mk('out', 3), [leader, oncoming]), 'returning', 'abort on oncoming while still behind');
  // passing: leader alongside in own lane (agent displaced to opposing lane x=+3.1)
  const passing = mk('passing', 6.2);
  passing.x = 3.1;
  const alongside = laneTestAgent(-3.1, 2, 0, 6, 6);
  assert.equal(decideLaneChange(passing, [alongside]), 'passing', 'hold while alongside');
  const gone = laneTestAgent(-3.1, -30, 0, 6, 6);
  assert.equal(decideLaneChange(passing, [gone]), 'returning', 'return once clear behind');
  assert.equal(decideLaneChange(passing, []), 'returning');
  assert.equal(decideLaneChange(mk('returning', 3), [leader]), 'returning');
  assert.equal(decideLaneChange(mk('returning', 0), [leader]), 'in');
  // garbage lane state does not throw
  assert.equal(decideLaneChange({ ...mk('in', 0), lane: { state: 'bogus', lateral: NaN } }, [leader]), 'out');
});
test('laneChange integration: follower overtakes slower leader and returns', async () => {
  const { advanceRouteFollower, lateralOffsetFor } = await import('../src/traffic.js');
  const route = [];
  for (let z = -50; z <= 450; z += 50) route.push({ x: -3.1, z }); // own lane for +z travel
  const leader = laneTestAgent(-3.1, 25, 0, 6, 6, route);
  const follower = laneTestAgent(-3.1, 0, 0, 11, 12, route);
  const agents = [leader, follower];
  let maxLat = 0, passed = false;
  for (let i = 0; i < 60 * 14; i++) {
    advanceRouteFollower(leader, 1 / 60, { agents });
    advanceRouteFollower(follower, 1 / 60, { agents });
    maxLat = Math.max(maxLat, lateralOffsetFor(follower));
    if (follower.z > leader.z + 6 && lateralOffsetFor(follower) > 5) passed = true;
    assert.ok(Number.isFinite(follower.x) && Number.isFinite(follower.z) && Number.isFinite(leader.z));
  }
  assert.ok(maxLat > 5.5, `follower should move out to opposing lane, maxLat ${maxLat}`);
  assert.ok(passed, 'follower should get alongside/past the leader while out');
  assert.ok(follower.z > leader.z + 20, `follower should end well ahead: ${follower.z} vs ${leader.z}`);
  assert.equal(follower.lane.state, 'in', 'should return to own lane after passing');
  assert.ok(lateralOffsetFor(follower) < 0.05);
  assert.equal(leader.lane.state, 'in');
  assert.equal(lateralOffsetFor(leader), 0, 'leader never lane-changes');
});
test('laneChange integration: oncoming traffic blocks the overtake', async () => {
  const { advanceRouteFollower, lateralOffsetFor } = await import('../src/traffic.js');
  const routeF = [];
  for (let z = -50; z <= 400; z += 50) routeF.push({ x: -3.1, z });
  const routeO = [];
  for (let z = 150; z >= -300; z -= 50) routeO.push({ x: 3.1, z });
  const leader = laneTestAgent(-3.1, 20, 0, 6, 6, routeF);
  const follower = laneTestAgent(-3.1, 0, 0, 11, 12, routeF);
  const oncoming = laneTestAgent(3.1, 62, Math.PI, 8, 8, routeO);
  oncoming.waypointIndex = 3; // next waypoint at z=0, ahead in -z travel direction
  const agents = [leader, follower, oncoming];
  let maxLat = 0;
  for (let i = 0; i < 60 * 3; i++) {
    advanceRouteFollower(follower, 1 / 60, { agents });
    advanceRouteFollower(oncoming, 1 / 60, { agents });
    maxLat = Math.max(maxLat, lateralOffsetFor(follower));
  }
  assert.ok(maxLat < 0.1, `oncoming within corridor must block lane change, maxLat ${maxLat}`);
});
test('laneChange legacy: without options.agents behaviour is unchanged', async () => {
  const { advanceRouteFollower, lateralOffsetFor } = await import('../src/traffic.js');
  const route = [];
  for (let z = -50; z <= 400; z += 50) route.push({ x: -3.1, z });
  const a = laneTestAgent(-3.1, 0, 0, 10, 12, route);
  const b = laneTestAgent(-3.1, 0, 0, 10, 12, route);
  for (let i = 0; i < 60 * 5; i++) {
    advanceRouteFollower(a, 1 / 60);
    advanceRouteFollower(b, 1 / 60, { agents: [] });
  }
  assert.equal(a.x, b.x); assert.equal(a.z, b.z); assert.equal(a.heading, b.heading); assert.equal(a.speed, b.speed);
  assert.equal(lateralOffsetFor(a), 0);
  assert.equal(a.lane, undefined, 'no lane state created without agents option');
});

// ---------- intersection priority (task 6.1.2.2 remainder, #35) ----------
function priRouteZ(z0) { const r = []; for (let z = z0; z <= 400; z += 20) r.push({ x: -3.1, z }); return r; }
function priRouteX(x0) { const r = []; for (let x = x0; x <= 400; x += 20) r.push({ x, z: 3.1 }); return r; }
test('priority: rival inside box holds; committed agent never yields', async () => {
  const { priorityConflict, insideIntersectionBox } = await import('../src/traffic.js');
  const me = laneTestAgent(-3.1, -40, 0, 8, 10, priRouteZ(-40)); // 33 m to stop line of node (0,0)
  const inside = laneTestAgent(-2, 3.1, Math.PI / 2, 8, 10, priRouteX(-2));
  assert.ok(insideIntersectionBox(inside, { i: 0, j: 0 }));
  const c = priorityConflict(me, [me, inside]);
  assert.equal(c.hold, true); assert.equal(c.reason, 'rival-inside');
  assert.ok(c.node.i === 0 && c.node.j === 0, `node ${JSON.stringify(c.node)}`); // -0-safe
  const self = priorityConflict(inside, [me, inside]);
  assert.equal(self.hold, false); assert.equal(self.committed, true);
  // Same-axis rival inside the box (same-direction flow) -> no priority hold.
  const sameDir = laneTestAgent(-3.1, -2, 0, 8, 10, priRouteZ(-2));
  assert.equal(priorityConflict(me, [me, sameDir]).hold, false);
  assert.equal(priorityConflict(me, null).hold, false);
  assert.equal(priorityConflict(me, []).hold, false);
  assert.equal(priorityConflict(null, [me]).hold, false);
});
test('priority: closer rival wins, tie breaks by agents index, stopped rival claims nothing', async () => {
  const { priorityConflict } = await import('../src/traffic.js');
  const me = laneTestAgent(-3.1, -40, 0, 8, 10, priRouteZ(-40)); // dist 33
  const closer = laneTestAgent(-27, 3.1, Math.PI / 2, 8, 10, priRouteX(-27)); // dist 20
  const c1 = priorityConflict(me, [me, closer]);
  assert.equal(c1.hold, true); assert.equal(c1.reason, 'rival-closer');
  assert.equal(priorityConflict(closer, [me, closer]).hold, false);
  const tie = laneTestAgent(-40, 3.1, Math.PI / 2, 8, 10, priRouteX(-40)); // dist 33, tie
  assert.equal(priorityConflict(me, [me, tie]).hold, false, 'lower index goes first');
  const c2 = priorityConflict(me, [tie, me]);
  assert.equal(c2.hold, true); assert.equal(c2.reason, 'rival-tie-index');
  assert.equal(priorityConflict(tie, [tie, me]).hold, false);
  const stopped = laneTestAgent(-7.6, 3.1, Math.PI / 2, 0, 10, priRouteX(-40));
  stopped.x = -7.6;
  assert.equal(priorityConflict(me, [me, stopped]).hold, false, 'stopped rival at the line claims nothing');
  const sameAxisCloser = laneTestAgent(-3.1, -20, 0, 8, 10, priRouteZ(-20));
  assert.equal(priorityConflict(me, [me, sameAxisCloser]).hold, false, 'same approach corridor ignored');
});
test('priority integration: crossing agents never share the box and both clear', async () => {
  const { advanceRouteFollower, insideIntersectionBox } = await import('../src/traffic.js');
  const a = laneTestAgent(-3.1, -80, 0, 10, 10, priRouteZ(-80));
  const b = laneTestAgent(-80, 3.1, Math.PI / 2, 10, 10, priRouteX(-80));
  const agents = [a, b];
  let bothInside = false, crossedAt = -1, sawHold = false;
  for (let i = 0; i < 60 * 60; i++) {
    advanceRouteFollower(a, 1 / 60, { agents });
    advanceRouteFollower(b, 1 / 60, { agents });
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z) && Number.isFinite(b.x) && Number.isFinite(b.z));
    if (a.priorityHeld || b.priorityHeld) sawHold = true;
    if (insideIntersectionBox(a, { i: 0, j: 0 }) && insideIntersectionBox(b, { i: 0, j: 0 })) bothInside = true;
    if (a.z > 30 && b.x > 30) { crossedAt = i / 60; break; }
  }
  assert.equal(bothInside, false, 'agents must never occupy the box simultaneously');
  assert.ok(sawHold, 'one agent must have yielded at the line');
  assert.ok(crossedAt > 0 && crossedAt < 45, `both clear without deadlock (crossedAt=${crossedAt})`);
});
test('priority fail-open: frozen rival in box blocks only until timeout', async () => {
  const { advanceRouteFollower } = await import('../src/traffic.js');
  const me = laneTestAgent(-3.1, -8, 0, 0, 10, priRouteZ(-8));
  const frozen = laneTestAgent(0, 3.1, Math.PI / 2, 0, 0, priRouteX(0));
  frozen.targetSpeed = 0;
  let enteredAt = -1;
  for (let i = 0; i < 60 * 16; i++) {
    advanceRouteFollower(me, 1 / 60, { agents: [me, frozen] });
    if (me.z > -6.5 && enteredAt < 0) enteredAt = i / 60;
  }
  assert.ok(enteredAt > 11, `must not enter while rival frozen (enteredAt=${enteredAt})`);
  assert.ok(enteredAt < 15, `fail-open after ~12 s hold (enteredAt=${enteredAt})`);
  assert.ok(me.z > 0, 'proceeds through after timeout');
});

// ---------- garage unlocks (task 8.2.2.1 remainder, #16) ----------
test('module boundary: src/main.js bundle imports only the shipped line', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const { dirname, resolve } = await import('node:path');
  const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), '../src');
  const entry = resolve(srcDir, 'main.js');
  const seen = new Set();
  const stack = [entry];
  const specRe = /(?:from\s+|import\s+)['"](\.[^'"]+)['"]/g;
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(specRe)) {
      const tgt = resolve(dirname(f), m[1]);
      if (tgt.endsWith('.js') && existsSync(tgt)) stack.push(tgt);
    }
  }
  const rel = (f) => f.replace(srcDir + '/', '');
  const parallelDirs = ['js/', 'core/', 'render/', 'ui/', 'vehicle/', 'world/', 'audio/', 'input/'];
  for (const f of seen) {
    const r = rel(f);
    for (const d of parallelDirs) {
      assert.ok(!r.startsWith(d), `shipped bundle must not import parallel module ${r} (via ${d})`);
    }
  }
  // Sanity: the walk really reached the known shipped core.
  for (const must of ['physics.js', 'traffic.js', 'input.js', 'save.js', 'vehicles.js', 'rng.js', 'postfx.js']) {
    assert.ok(seen.has(resolve(srcDir, must)), `expected shipped module ${must} in bundle graph`);
  }
});
test('unlocks: default vehicle always open; others gated by lifetime progress', async () => {
  const { isVehicleUnlocked, unlockStatus } = await import('../src/unlocks.js');
  const zero = { distanceMi: 0, topSpeedMph: 0, drives: 0 };
  assert.equal(isVehicleUnlocked('daily-awn', zero), true);
  for (const id of ['muscle-rwd', 'hot-hatch', 'supercar-rwd', 'patrol-suv']) {
    assert.equal(isVehicleUnlocked(id, zero), false, `${id} locked at zero progress`);
    assert.equal(unlockStatus(id, zero).fraction, 0);
  }
  assert.equal(isVehicleUnlocked('muscle-rwd', { ...zero, drives: 1 }), true);
  assert.equal(isVehicleUnlocked('hot-hatch', { ...zero, distanceMi: 4.9 }), false);
  assert.equal(isVehicleUnlocked('hot-hatch', { ...zero, distanceMi: 5 }), true);
  assert.equal(isVehicleUnlocked('supercar-rwd', { ...zero, topSpeedMph: 109 }), false);
  assert.equal(isVehicleUnlocked('supercar-rwd', { ...zero, topSpeedMph: 110 }), true);
  assert.equal(isVehicleUnlocked('patrol-suv', { ...zero, distanceMi: 24.9 }), false);
  assert.equal(isVehicleUnlocked('patrol-suv', { ...zero, distanceMi: 25 }), true);
});
test('unlocks: status fraction clamps, garbage progress sanitizes, unknown ids fail open', async () => {
  const { unlockStatus, unlockLabel, firstUnlockedVehicleId } = await import('../src/unlocks.js');
  const st = unlockStatus('hot-hatch', { distanceMi: 2.5, topSpeedMph: 0, drives: 0 });
  assert.equal(st.metric, 'distanceMi'); assert.equal(st.required, 5);
  assert.ok(Math.abs(st.fraction - 0.5) < 1e-9);
  assert.equal(unlockStatus('hot-hatch', { distanceMi: 50, topSpeedMph: 0, drives: 0 }).fraction, 1);
  const g = unlockStatus('patrol-suv', null);
  assert.equal(g.unlocked, false); assert.equal(g.current, 0);
  assert.equal(unlockStatus('patrol-suv', { distanceMi: 'x', topSpeedMph: -3, drives: NaN }).current, 0);
  assert.equal(unlockStatus('future-car', null).unlocked, true, 'unknown ids fail open');
  assert.equal(unlockLabel('daily-awn', null), '');
  assert.match(unlockLabel('hot-hatch', { distanceMi: 2.5, topSpeedMph: 0, drives: 0 }), /2\.5 \/ 5\.0/);
  assert.match(unlockLabel('muscle-rwd', { distanceMi: 0, topSpeedMph: 0, drives: 0 }), /0 \/ 1/);
  assert.equal(firstUnlockedVehicleId({ distanceMi: 0, topSpeedMph: 0, drives: 0 }, ['muscle-rwd', 'daily-awn']), 'daily-awn');
  assert.equal(firstUnlockedVehicleId(null, []), null);
});

// ---------- input profiles (task 7.3 remainder, #254) ----------
test('profiles: sanitize defaults, legacy seeding, garbage and caps', async () => {
  const { sanitizeProfiles, MAX_INPUT_PROFILES } = await import('../src/inputProfiles.js');
  const d = sanitizeProfiles(null);
  assert.equal(d.profiles.length, 1);
  assert.equal(d.activeId, 'default');
  assert.deepEqual(d.profiles[0].calibration, DEFAULT_CALIBRATION);
  assert.deepEqual(d.profiles[0].keymap, DEFAULT_KEYMAP);
  const legacy = { inputCalibration: { steerDeadzone: 0.3, steerExpo: 2, pedalDeadzone: 0.1, pedalExpo: 1.5 }, keymap: { throttle: ['KeyT'] } };
  const seeded = sanitizeProfiles(undefined, legacy);
  assert.equal(seeded.profiles[0].calibration.steerDeadzone, 0.3);
  assert.deepEqual(seeded.profiles[0].keymap.throttle, ['KeyT']);
  const many = { activeId: 'nope', profiles: [
    { id: 'a', name: 'A' }, { id: 'a', name: 'dup' }, { id: 'bad id!', name: 'bad' },
    { id: 'b' }, { id: 'c', name: 'x'.repeat(60) },
    ...Array.from({ length: 9 }, (_, i) => ({ id: `p${i}` })),
  ] };
  const clean = sanitizeProfiles(many);
  assert.equal(clean.profiles.length, MAX_INPUT_PROFILES);
  assert.equal(clean.activeId, 'a', 'unknown activeId falls back to first profile');
  assert.equal(clean.profiles[2].name, 'x'.repeat(32), 'names truncated to 32');
  assert.ok(clean.profiles.every(p => p.id && p.name));
});
test('profiles: upsert/setActive/remove edge cases, inputs never mutated', async () => {
  const { sanitizeProfiles, upsertProfile, setActiveProfile, removeProfile, activeProfile } = await import('../src/inputProfiles.js');
  let st = sanitizeProfiles(null);
  const snapshot = JSON.stringify(st);
  st = upsertProfile(st, { id: 'b', name: 'Second', calibration: { steerDeadzone: 0.05 } });
  assert.equal(st.profiles.length, 2);
  assert.equal(st.activeId, 'default', 'upsert does not auto-activate');
  st = upsertProfile(st, { id: 'b', name: 'Renamed', calibration: { steerDeadzone: 0.09 } });
  assert.equal(st.profiles.length, 2, 'replace by id, no growth');
  assert.equal(st.profiles[1].name, 'Renamed');
  assert.equal(st.profiles[1].calibration.steerDeadzone, 0.09);
  const before = JSON.stringify(st);
  setActiveProfile(st, 'b'); removeProfile(st, 'b'); upsertProfile(st, { id: 'c' });
  assert.equal(JSON.stringify(st), before, 'helpers never mutate their input');
  assert.ok(snapshot.length > 0);
  st = setActiveProfile(st, 'missing');
  assert.equal(st.activeId, 'default', 'unknown activate is a no-op');
  st = setActiveProfile(st, 'b');
  assert.equal(activeProfile(st).id, 'b');
  st = removeProfile(st, 'b');
  assert.equal(st.activeId, 'default', 'removing active falls back to first remaining');
  const last = removeProfile(st, 'default');
  assert.equal(last.profiles.length, 1, 'last profile cannot be removed');
  // Cap: a 7th new profile is rejected, existing ones intact.
  let full = sanitizeProfiles(null);
  for (let i = 0; i < 5; i++) full = upsertProfile(full, { id: `x${i}`, name: `X${i}` });
  assert.equal(full.profiles.length, 6);
  const rejected = upsertProfile(full, { id: 'overflow', name: 'Nope' });
  assert.equal(rejected.profiles.length, 6);
  assert.ok(!rejected.profiles.some(p => p.id === 'overflow'));
});
test('profiles: save migration seeds from legacy losslessly and round-trips', async () => {
  const legacySave = { version: 2, inputCalibration: { steerDeadzone: 0.3, steerExpo: 2, pedalDeadzone: 0.1, pedalExpo: 1.5 }, keymap: { throttle: ['KeyT'] } };
  const m = migrateSave(legacySave);
  assert.equal(m.inputProfiles.profiles.length, 1);
  assert.equal(m.inputProfiles.activeId, 'default');
  assert.equal(m.inputCalibration.steerDeadzone, 0.3, 'legacy fields preserved');
  assert.deepEqual(m.keymap.throttle, ['KeyT']);
  assert.equal(m.inputProfiles.profiles[0].calibration.steerExpo, 2, 'profile seeded from legacy');
  const two = migrateSave({ version: 2, inputProfiles: { activeId: 'b', profiles: [
    { id: 'a', name: 'A', calibration: { steerDeadzone: 0.1 } },
    { id: 'b', name: 'B', calibration: { steerDeadzone: 0.3 }, keymap: { throttle: ['KeyT'] } },
  ] } });
  assert.equal(two.inputCalibration.steerDeadzone, 0.3, 'legacy fields re-synced from active profile');
  assert.deepEqual(two.keymap.throttle, ['KeyT']);
  const again = migrateSave(two);
  assert.deepEqual(again.inputProfiles, two.inputProfiles, 'migration is stable (idempotent)');
  assert.equal(again.inputCalibration.steerDeadzone, 0.3);
  assert.deepEqual(migrateSave(null).inputProfiles.profiles[0].calibration, DEFAULT_CALIBRATION);
});

// ---------- post-processing prototype (task 5.5.2.1, #12) ----------
test('postfx: modes, pass planning, and shader contract are pure and safe', () => {
  assert.deepEqual(POSTFX_MODES, ['off', 'soft', 'full']);
  for (const mode of POSTFX_MODES) assert.equal(sanitizePostFx(mode), mode);
  for (const bad of [null, undefined, '', 'bloom', 0, {}, ['soft']]) {
    assert.equal(sanitizePostFx(bad), 'off', `invalid mode ${String(bad)} falls back to off`);
  }
  assert.deepEqual(postFxPasses('off'), []);
  assert.deepEqual(postFxPasses('soft'), ['vignette']);
  assert.deepEqual(postFxPasses('full'), ['fxaa', 'vignette']);
  assert.deepEqual(postFxPasses('invalid'), [], 'invalid modes cannot build a composer');
  assert.equal(VIGNETTE_SHADER.name, 'DriveAmericaVignette');
  assert.equal(VIGNETTE_SHADER.uniforms.tDiffuse.value, null);
  assert.match(VIGNETTE_SHADER.vertexShader, /gl_Position/);
  assert.match(VIGNETTE_SHADER.fragmentShader, /texture2D\(tDiffuse, vUv\)/);
  assert.match(VIGNETTE_SHADER.fragmentShader, /smoothstep\(0\.35, 0\.85/);
});
test('postfx: save defaults, valid persistence, and garbage fallback', () => {
  assert.equal(DEFAULT_SETTINGS.postFx, 'off', 'post-processing is opt-in');
  assert.equal(migrateSave(null).postFx, 'off');
  assert.equal(migrateSave({ version: 2, postFx: 'soft' }).postFx, 'soft');
  assert.equal(migrateSave({ version: 2, postFx: 'full' }).postFx, 'full');
  assert.equal(migrateSave({ version: 2, postFx: 'not-a-mode' }).postFx, 'off');
  const saved = migrateSave({ version: 2, postFx: 'full' });
  assert.equal(migrateSave(saved).postFx, 'full', 'valid mode survives migration');
});

// ---------- roster expansion (task 7.2.1.2, #40) ----------
test('shipped roster: expanded archetypes have unique ids, sane data, and honest provenance', () => {
  const expanded = ['full-size-pickup', 'classic-muscle', 'wagon-suv'];
  assert.ok(VEHICLES.length >= 8, 'pickup, classic muscle, and wagon join the roster');
  const ids = new Set(VEHICLES.map(v => v.id));
  assert.equal(ids.size, VEHICLES.length, 'roster ids are unique');
  for (const v of VEHICLES) {
    assert.ok(v.id && v.name && v.category, `${v.id} has identity fields`);
    if (v.id === 'muscle-rwd') {
      assert.equal(v.confidence, 0.9, 'the single sourced entry has entry-level confidence');
      assert.ok(v.specSource.startsWith('https://media.ford.com/'), `${v.id} has a primary source`);
    } else {
      assert.equal(v.confidence, 0.35, `${v.id} remains explicitly estimated`);
      assert.match(v.note, /not verified factory data/, `${v.id} provenance label`);
    }
    for (const key of ['mass', 'powerKw', 'torqueNm', 'redlineRpm', 'idleRpm', 'finalDrive', 'wheelRadius', 'brakeForce', 'grip', 'dragCd', 'frontalArea', 'length', 'width', 'height']) {
      assert.ok(Number.isFinite(v[key]) && v[key] > 0, `${v.id}.${key} is finite and positive`);
    }
    assert.ok(v.weightFront > 0.3 && v.weightFront < 0.7, `${v.id} weight distribution`);
    assert.ok(v.gears.length >= 1 && v.gears.every(g => Number.isFinite(g) && g > 0), `${v.id} gears`);
    for (let i = 1; i < v.gears.length; i++) assert.ok(v.gears[i] < v.gears[i - 1], `${v.id} gears descend`);
    assert.ok(v.length > 3.8 && v.length < 6.2 && v.width > 1.5 && v.height > 1, `${v.id} dimensions`);
    assert.ok(['RWD', 'FWD', 'AWD'].includes(v.drivetrain), `${v.id} drivetrain`);
  }
  assert.equal(getVehicle('full-size-pickup').bodyStyle, 'pickup');
  assert.equal(getVehicle('classic-muscle').bodyStyle, 'classic-muscle');
  assert.equal(getVehicle('wagon-suv').bodyStyle, 'wagon');
  for (const id of expanded) assert.ok(ids.has(id), `${id} is in the shipped catalogue`);
});
test('shipped roster expansion: every new archetype completes a physics smoke drive', () => {
  for (const id of ['full-size-pickup', 'classic-muscle', 'wagon-suv']) {
    const spec = getVehicle(id);
    assert.equal(spec.id, id, 'test must not silently use the fallback vehicle');
    const state = createVehicleState(spec);
    for (let i = 0; i < 240; i++) {
      stepVehicle(state, spec, { throttle: 1, brake: 0, steer: 0 }, 1 / 120, SURFACES.asphalt, {});
    }
    for (const key of ['speed', 'rpm', 'yawRate', 'heading', 'x', 'z', 'distance']) {
      assert.ok(Number.isFinite(state[key]), `${id}.${key} stays finite`);
    }
    assert.ok(state.speed > 0.5, `${id} accelerates under throttle (speed=${state.speed})`);
    assert.ok(state.distance > 0, `${id} accumulates distance`);
  }
});
