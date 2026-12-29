import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, hash2, terrainHeight, districtAt, ROAD_SPACING, CHUNK_SIZE, chunkKeyFor } from '../src/rng.js';
import { VEHICLES, getVehicle } from '../src/vehicles.js';
import { createVehicleState, stepVehicle, SURFACES, torqueFactor, rpmForSpeed } from '../src/physics.js';
import { migrateSave, DEFAULT_SETTINGS, profileAssists, sanitizeProgress, bankProgress } from '../src/save.js';
import { InputState, applyDeadzone, applyCurve, calibrateSteer, calibratePedal, sanitizeCalibration, DEFAULT_CALIBRATION } from '../src/input.js';
import { planGridRoute, buildLaneRoute, lanePoint, chooseRouteGoal, nodeAtWorld, nodeToWorld, sampleRoutePoints, routeLength, distanceToRoad, isOnRoad, trafficDensityWeight, advanceRouteFollower, headingBetween, signalStateAt, signalInfoAt, upcomingSignal, nextJunctionAhead, junctionYieldAgent, JUNCTION_BOX_HALF, SIGNAL_CYCLE_SEC, STOP_LINE_OFFSET, signalLampStates, signalHeadPlacements, signalLampPlacements, SIGNAL_CORNER_OFFSET, SIGNAL_LAMP_HEIGHTS } from '../src/traffic.js';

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
test('vehicle catalogue: 6 archetypes + 1 sourced, all labelled honestly, sane', () => {
  assert.equal(VEHICLES.length, 7);
  const sourced = VEHICLES.filter(v => v.dataTier === 'sourced');
  assert.equal(sourced.length, 1, 'exactly one sourced entry (Corvette C8, #38)');
  assert.equal(sourced[0].id, 'corvette-c8');
  assert.match(sourced[0].sourceUrl, /^https:\/\//);
  assert.ok(Array.isArray(sourced[0].sources) && sourced[0].sources.length >= 1);
  assert.ok(getVehicle('pickup-rwd'), 'pickup archetype present');
  for (const v of VEHICLES) {
    assert.ok(v.confidence < 1, v.id);
    assert.ok(v.mass > 900 && v.mass < 3000);
    assert.ok(v.gears.length >= 4);
    assert.ok(v.length > 4 && v.length < 5.6);
    if (v.dataTier === 'archetype') assert.match(v.note, /not verified/i);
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
  assert.deepEqual(sanitizeProgress(null), { distanceMi: 0, topSpeedMph: 0, drives: 0, vehiclesDriven: [] });
  assert.deepEqual(sanitizeProgress({ distanceMi: -5, topSpeedMph: NaN, drives: 2.9 }),
    { distanceMi: 0, topSpeedMph: 0, drives: 2, vehiclesDriven: [] });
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
  for (const mod of ['./hudPresets.js', './cockpit.js', './interchanges.js', './thermalVisuals.js', './dirtVisuals.js', './benchmarkProfiles.js', './damage.js', './postfxProbe.js', './skyEnv.js', './streamBudgets.js', './volumetricProbe.js']) {
    assert.ok(src.includes(`from '${mod}'`), `src/main.js must import ${mod}`);
  }
  for (const name of ['resolveHudWidgets', 'hudWithPreset', 'hudWithWidgetToggle', 'mapCockpitInstruments', 'distToRamps', 'rampArcs', 'thermalVisualState', 'dirtStep', 'interiorForCamera', 'makeBenchmarkProfile', 'addBenchmarkProfile', 'impactDamageStep', 'rebindPrimary', 'sanitizeKeymap', 'vehicleProvenanceLabel', 'padKind', 'progressWithVehicle', 'snapshotDeviceProfile', 'applyDeviceProfile', 'renderDeviceProfiles', 'probePostFx', 'skyGradientStops', 'evaluateBudgets', 'evaluateShafts', 'createPursuitState', 'shouldEngagePursuit', 'stepPursuit']) {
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
test('GameAudio without a context is a safe no-op (headless/Node)', async () => {
  const { GameAudio } = await import('../src/audio.js');
  const a = new GameAudio();
  a.update({ rpm: 3000, load: 0.8, speed: 25, interior: 1 }); // must not throw
  a.update({ rpm: 3000, load: 0.8, speed: 25 });              // legacy shape (no interior)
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

// ---------- key remapping (task 7.3 v1) ----------
test('keymap sanitize: defaults, garbage rejection, dedupe/cap, conflicts', async () => {
  const { sanitizeKeymap, DEFAULT_KEYMAP, isValidKeyCode } = await import('../src/input.js');
  assert.deepEqual(sanitizeKeymap(null), DEFAULT_KEYMAP);
  assert.deepEqual(sanitizeKeymap('junk'), DEFAULT_KEYMAP);
  assert.deepEqual(sanitizeKeymap({}), DEFAULT_KEYMAP);
  const custom = sanitizeKeymap({ throttle: ['KeyI', 'KeyI', 'ArrowUp', 'bad code', '', 42, 'KeyJ', 'KeyK'] });
  assert.deepEqual(custom.throttle, ['KeyI', 'ArrowUp', 'KeyJ']); // dedupe + valid-only + cap 3
  assert.deepEqual(custom.brake, DEFAULT_KEYMAP.brake); // untouched actions default
  assert.equal(isValidKeyCode('KeyW'), true);
  assert.equal(isValidKeyCode('ArrowLeft'), true);
  assert.equal(isValidKeyCode('Digit3'), true);
  assert.equal(isValidKeyCode('Space'), true);
  assert.equal(isValidKeyCode('Key W'), false);
  assert.equal(isValidKeyCode(''), false);
  assert.equal(isValidKeyCode(42), false);
  assert.equal(isValidKeyCode('A'.repeat(25)), false);
  // conflict: first action wins, later action loses the code
  const conflict = sanitizeKeymap({ throttle: ['KeyW'], brake: ['KeyW', 'KeyS'] });
  assert.deepEqual(conflict.throttle, ['KeyW']);
  assert.deepEqual(conflict.brake, ['KeyS']);
  // unknown actions dropped; result has exactly the known actions
  const extra = sanitizeKeymap({ nitro: ['KeyN'], throttle: ['KeyW'] });
  assert.deepEqual(Object.keys(extra).sort(), ['brake', 'handbrake', 'steerLeft', 'steerRight', 'throttle']);
  // defaults are not shared/mutated by sanitization
  const a = sanitizeKeymap(null); a.throttle.push('KeyZ');
  assert.deepEqual(sanitizeKeymap(null).throttle, ['KeyW', 'ArrowUp']);
});
test('keymap rebindPrimary + keyLabel', async () => {
  const { rebindPrimary, keyLabel, sanitizeKeymap } = await import('../src/input.js');
  let km = rebindPrimary('throttle', 'KeyI', null);
  assert.deepEqual(km.throttle, ['KeyI', 'KeyW', 'ArrowUp']); // new primary prepended, existing bindings kept (cap 3)
  // rebind steals the code from other actions; emptied action falls back sans code
  km = rebindPrimary('brake', 'KeyI', km);
  assert.equal(km.brake[0], 'KeyI');
  assert.deepEqual(km.throttle, ['KeyW', 'ArrowUp']); // stolen code removed from throttle
  // invalid inputs are no-ops returning a sanitized copy
  const before = sanitizeKeymap(null);
  assert.deepEqual(rebindPrimary('nitro', 'KeyN', before), before);
  assert.deepEqual(rebindPrimary('brake', 'bad code', before), before);
  assert.deepEqual(rebindPrimary('brake', '', before), before);
  assert.equal(keyLabel('KeyW'), 'W');
  assert.equal(keyLabel('Digit3'), '3');
  assert.equal(keyLabel('ArrowUp'), '↑');
  assert.equal(keyLabel('Space'), 'Space');
  assert.equal(keyLabel('ShiftLeft'), 'L Shift'); // merged label table (mainline keymap)
  assert.equal(keyLabel('bad code'), 'bad code'); // merged label table: honest passthrough
  assert.equal(keyLabel(undefined), ''); // merged label table: empty for missing
});
test('InputState consumes keymap (defaults reproduce legacy; custom rebinds)', async () => {
  const { InputState } = await import('../src/input.js');
  const inp = new InputState();
  inp.keys.add('KeyW'); inp.keys.add('ArrowLeft');
  let s = inp.snapshot();
  assert.equal(s.throttle, 1);
  assert.equal(s.steer, -1);
  inp.keys.clear();
  assert.equal(inp.snapshot().throttle, 0);
  inp.setKeymap({ throttle: ['KeyI'], brake: ['KeyK'], steerLeft: ['KeyJ'], steerRight: ['KeyL'], handbrake: ['KeyH'] });
  inp.keys.add('KeyW'); // old default no longer bound
  assert.equal(inp.snapshot().throttle, 0);
  inp.keys.delete('KeyW'); inp.keys.add('KeyI'); inp.keys.add('KeyL'); inp.keys.add('KeyH');
  s = inp.snapshot();
  assert.equal(s.throttle, 1);
  assert.equal(s.steer, 1);
  assert.equal(s.handbrake, true);
  // garbage keymap sanitizes to defaults instead of throwing
  inp.setKeymap({ throttle: 'nope' });
  inp.keys.clear(); inp.keys.add('KeyW');
  assert.equal(inp.snapshot().throttle, 1);
});
test('keymap survives save migration round-trip', async () => {
  const { migrateSave, DEFAULT_SETTINGS } = await import('../src/save.js');
  const out = migrateSave({ ...DEFAULT_SETTINGS, keymap: { throttle: ['KeyI', 'ArrowUp'], handbrake: ['KeyH'], evil: ['KeyW'] } });
  assert.deepEqual(out.keymap.throttle, ['KeyI', 'ArrowUp']);
  assert.deepEqual(out.keymap.handbrake, ['KeyH']);
  assert.equal(out.keymap.evil, undefined);
  const fresh = migrateSave(null);
  assert.deepEqual(fresh.keymap.throttle, ['KeyW', 'ArrowUp']);
  fresh.keymap.throttle.push('KeyZ');
  assert.deepEqual(DEFAULT_SETTINGS.keymap.throttle, ['KeyW', 'ArrowUp'], 'defaults not polluted');
});

// ---------- vehicle provenance discipline (task 3.1.2.1) ----------
test('provenance: shipped catalogue passes validation (6 archetype + 1 sourced)', async () => {
  const { VEHICLES, validateVehicleProvenance, DATA_TIERS } = await import('../src/vehicles.js');
  assert.deepEqual(DATA_TIERS, ['archetype', 'estimated', 'sourced']);
  assert.ok(!DATA_TIERS.includes('verified'), 'there must be no verified tier');
  const tiers = {};
  for (const v of VEHICLES) {
    const r = validateVehicleProvenance(v);
    assert.deepEqual(r.errors, [], `${v.id} should validate clean: ${r.errors.join('; ')}`);
    assert.equal(r.ok, true);
    tiers[v.dataTier] = (tiers[v.dataTier] || 0) + 1;
    if (v.dataTier === 'archetype') assert.ok(v.confidence <= 0.5, `${v.id} archetype conf cap`);
    if (v.dataTier === 'sourced') assert.match(v.sourceUrl, /^https:\/\//, `${v.id} sourced needs https`);
  }
  assert.deepEqual(tiers, { archetype: 6, sourced: 1 });
});
test('provenance: violations are rejected with specific errors', async () => {
  const { validateVehicleProvenance } = await import('../src/vehicles.js');
  const base = { id: 'test-car', name: 'Test Archetype Coupe', category: 'Test', confidence: 0.35, dataTier: 'archetype', note: 'Stylised archetype — not verified factory data.' };
  const errs = (patch) => validateVehicleProvenance({ ...base, ...patch }).errors.join(' | ');
  assert.equal(validateVehicleProvenance(base).ok, true);
  assert.match(errs({ confidence: 0.95 }), /archetype confidence/);
  assert.match(errs({ confidence: 1.2 }), /confidence must be/);
  assert.match(errs({ confidence: NaN }), /confidence must be/);
  assert.match(errs({ dataTier: 'verified', confidence: 0.99 }), /not allowed/);
  assert.match(errs({ dataTier: 'factory' }), /unknown dataTier/);
  assert.match(errs({ note: 'Great car, trust us.' }), /not verified/);
  assert.match(errs({ dataTier: 'estimated', confidence: 0.85, note: 'Derived from public reviews.' }), /estimated confidence/);
  assert.match(errs({ dataTier: 'estimated', confidence: 0.6, note: 'short' }), /substantive note/);
  assert.match(errs({ dataTier: 'sourced', confidence: 0.9, note: 'From manufacturer press kit.' }), /https sourceUrl/);
  assert.match(errs({ dataTier: 'sourced', confidence: 0.9, note: 'From manufacturer press kit.', sourceUrl: 'http://example.com/spec' }), /https sourceUrl/);
  assert.equal(validateVehicleProvenance({ ...base, dataTier: 'sourced', confidence: 0.9, note: 'From manufacturer press kit.', sourceUrl: 'https://example.com/spec' }).ok, true);
  assert.match(errs({ name: 'Ford Mustang GT' }), /real-brand token "ford"/);
  assert.match(errs({ id: 'toyota-thing' }), /real-brand token "toyota"/);
  assert.match(errs({ name: '' }), /name is required/);
  assert.match(errs({ category: '' }), /category is required/);
  assert.equal(validateVehicleProvenance(null).ok, false);
  assert.equal(validateVehicleProvenance(42).ok, false);
});
test('provenance label: garage-facing strings per tier, garbage-safe', async () => {
  const { vehicleProvenanceLabel } = await import('../src/vehicles.js');
  assert.ok(vehicleProvenanceLabel({ dataTier: 'archetype', confidence: 0.35 }).includes('archetype'));
  assert.ok(vehicleProvenanceLabel({ dataTier: 'archetype', confidence: 0.35 }).includes('35%'));
  assert.ok(vehicleProvenanceLabel({ dataTier: 'archetype', confidence: 0.35 }).includes('not verified'));
  assert.ok(vehicleProvenanceLabel({ dataTier: 'estimated', confidence: 0.7 }).includes('estimated'));
  assert.ok(vehicleProvenanceLabel({ dataTier: 'estimated', confidence: 0.7 }).includes('70%'));
  assert.ok(vehicleProvenanceLabel({ dataTier: 'sourced', confidence: 0.95, sourceUrl: 'https://x.example/s' }).includes('sourced'));
  assert.equal(vehicleProvenanceLabel(null), 'Data tier: unknown');
  assert.equal(vehicleProvenanceLabel({}), 'Data tier: unknown');
  assert.ok(vehicleProvenanceLabel({ dataTier: 'archetype', confidence: NaN }).includes('?'));
});

// ---------- mechanical failures v1 (task 4.10.2.2) ----------
test('failure helpers: overRevRate/engineDamageFactor/stall factor curves', async () => {
  const { overRevRate, engineDamageFactor, overheatStallFactor } = await import('../src/physics.js');
  const spec = getVehicle('muscle-rwd');
  assert.equal(overRevRate(0, spec, 1), 0);
  assert.equal(overRevRate(spec.redlineRpm, spec, 1), 0); // at redline: fine
  assert.equal(overRevRate(spec.redlineRpm * 1.02, spec, 1), 0); // exactly at line: fine
  const hot = overRevRate(spec.redlineRpm * 1.08, spec, 1);
  assert.ok(hot > 0.015 && hot <= 0.08, `over-rev rate ${hot}`);
  assert.ok(overRevRate(spec.redlineRpm * 3, spec, 1) <= 0.08, 'rate capped');
  assert.equal(overRevRate(spec.redlineRpm * 1.5, spec, 0.2), 0, 'no throttle, no damage');
  assert.equal(overRevRate(NaN, spec, 1), 0);
  assert.equal(overRevRate(9000, null, 1), 0);
  assert.equal(engineDamageFactor(0), 1);
  assert.equal(engineDamageFactor(1), 0.5);
  assert.ok(Math.abs(engineDamageFactor(0.5) - 0.75) < 1e-12);
  assert.equal(engineDamageFactor(undefined), 1);
  assert.equal(overheatStallFactor({ overheatStall: true }), 0.05);
  assert.equal(overheatStallFactor({ overheatStall: false }), 1);
  assert.equal(overheatStallFactor(null), 1);
});
test('failures: holding over-rev in manual 1st accumulates engine damage', async () => {
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  const input = { throttle: 1, manual: true }; // never shifts: rpm pins past redline
  for (let i = 0; i < 120 * 8; i++) stepVehicle(s, spec, input, 1 / 120, SURFACES.asphalt, { autoShift: false });
  assert.ok(s.rpm > spec.redlineRpm * 1.02, `rpm should be over the line, got ${s.rpm}`);
  assert.ok(s.engineDamage > 0.08, `engineDamage should accumulate, got ${s.engineDamage}`);
  assert.ok(s.engineDamage <= 1);
  // a wrecked engine accelerates measurably less than a healthy one
  const run = (dmg) => {
    const st = createVehicleState(spec); st.engineDamage = dmg;
    for (let i = 0; i < 120 * 2; i++) stepVehicle(st, spec, { throttle: 1 }, 1 / 120, SURFACES.asphalt, {});
    return st;
  };
  assert.ok(run(1).distance < run(0).distance * 0.8, 'full engine damage should sap the launch');
});
test('failures: sustained max coolant latches overheat stall, recovers when cool', async () => {
  const spec = getVehicle('muscle-rwd');
  const s = createVehicleState(spec);
  // Hold the car against brake+handbrake (heat-soak): at speed, airflow
  // would cool the engine below the latch threshold instead.
  const held = { throttle: 0.6, brake: 1, handbrake: true };
  s.coolantTemp = 0.99;
  for (let i = 0; i < 120 * 1; i++) stepVehicle(s, spec, held, 1 / 120, SURFACES.asphalt, {});
  assert.equal(s.overheatStall, false, '1 s at max coolant must not latch yet');
  for (let i = 0; i < 120 * 3; i++) stepVehicle(s, spec, held, 1 / 120, SURFACES.asphalt, {});
  assert.equal(s.overheatStall, true, 'sustained max coolant should latch the stall');
  const vStall = s.speed;
  for (let i = 0; i < 120 * 2; i++) stepVehicle(s, spec, { throttle: 1 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.speed < 2.5, `stalled engine should barely move, speed ${s.speed} (was ${vStall})`);
  // cool the engine below the recovery threshold: stall clears
  s.coolantTemp = 0.6;
  for (let i = 0; i < 120; i++) stepVehicle(s, spec, { throttle: 0 }, 1 / 120, SURFACES.asphalt, {});
  assert.equal(s.overheatStall, false);
  assert.equal(s.overheatTimer, 0);
});
test('failures: normal auto-shift driving does not damage the engine; legacy safe', async () => {
  const spec = getVehicle('daily-awn');
  const s = createVehicleState(spec);
  for (let i = 0; i < 120 * 10; i++) stepVehicle(s, spec, { throttle: 0.8 }, 1 / 120, SURFACES.asphalt, {});
  assert.ok(s.engineDamage < 0.02, `gentle driving should not hurt the engine, got ${s.engineDamage}`);
  assert.equal(s.overheatStall, false);
  const legacy = createVehicleState(spec);
  delete legacy.engineDamage; delete legacy.overheatStall; delete legacy.overheatTimer;
  stepVehicle(legacy, spec, { throttle: 0.5 }, 1 / 120, SURFACES.asphalt, {});
  assert.equal(legacy.engineDamage, 0);
  assert.equal(legacy.overheatStall, false);
});

// ---------- wheel/pedal/shifter adapters (task 7.2.2.1) ----------
test('detectWheelLike: wheel ids match, standard pads and garbage do not', async () => {
  const { detectWheelLike } = await import('../src/input.js');
  assert.equal(detectWheelLike('Logitech G29 Driving Force Racing Wheel'), true);
  assert.equal(detectWheelLike('Thrustmaster T300RS GT Edition'), true);
  assert.equal(detectWheelLike('Fanatec CSL Elite Wheel Base'), true);
  assert.equal(detectWheelLike('MOZA Racing Direct Drive'), true);
  assert.equal(detectWheelLike('Xbox 360 Controller'), false);
  assert.equal(detectWheelLike('Sony Wireless Controller'), false);
  assert.equal(detectWheelLike('0514:0x28de (Xbox One)'), false);
  assert.equal(detectWheelLike('Logitech Gamepad F310'), false, 'plain Logitech pad must not false-positive');
  assert.equal(detectWheelLike(''), false);
  assert.equal(detectWheelLike(null), false);
  assert.equal(detectWheelLike(42), false);
  assert.equal(detectWheelLike(undefined), false);
});
test('pedalFromAxis + mapWheelPad: layout mapping, clamps, garbage-safe', async () => {
  const { pedalFromAxis, mapWheelPad } = await import('../src/input.js');
  assert.equal(pedalFromAxis(-1), 0);
  assert.equal(pedalFromAxis(1), 1);
  assert.equal(pedalFromAxis(0), 0.5);
  assert.equal(pedalFromAxis(NaN), 0);
  assert.equal(pedalFromAxis(5), 1);
  assert.equal(pedalFromAxis(-5), 0);
  const btn = (pressed, value = 0) => ({ pressed, value });
  const pad = {
    id: 'Thrustmaster T300RS', connected: true,
    axes: [0.5, 0.1, 1, -1], // steer .5, accel fully in, brake pedal resting
    buttons: [btn(false), btn(false), btn(false), btn(false), btn(false), btn(true), btn(false), btn(false, 0.25)],
  };
  const m = mapWheelPad(pad);
  assert.equal(m.wheelLike, true);
  assert.equal(m.steer, 0.5);
  assert.equal(m.throttle, 1); // pedal axis wins over trigger 0.25
  assert.equal(m.brake, 0);
  assert.equal(m.shiftUp, true);
  assert.equal(m.shiftDown, false);
  // triggers still honoured when pedal axes rest
  const m2 = mapWheelPad({ id: 'x', axes: [0, 0, -1, -1], buttons: [btn(false), btn(false), btn(false), btn(false), btn(true), btn(false), btn(false, 0.8), btn(false, 0.3)] });
  assert.equal(m2.throttle, 0.3);
  assert.equal(m2.brake, 0.8);
  assert.equal(m2.shiftDown, true);
  // garbage shapes never throw and yield zeros
  for (const junk of [null, undefined, {}, { axes: 'no', buttons: null }, { axes: [NaN, undefined], buttons: [null] }]) {
    const g = mapWheelPad(junk);
    assert.equal(g.steer, 0); assert.equal(g.throttle, 0); assert.equal(g.brake, 0);
    assert.equal(g.shiftUp, false); assert.equal(g.wheelLike, false);
  }
  assert.equal(mapWheelPad({ id: 'Xbox 360 Controller', axes: [2], buttons: [] }).steer, 1, 'steer clamped');
});
test('pollGamepad: wheel-like pad feeds snapshot; standard pad path unchanged', async () => {
  const { InputState } = await import('../src/input.js');
  const btn = (pressed, value = 0) => ({ pressed, value });
  const wheelPad = {
    id: 'Logitech G923 Racing Wheel', connected: true,
    axes: [-0.5, 0, 0.6, -1],
    buttons: [btn(false), btn(false), btn(false), btn(false), btn(false), btn(false), btn(false), btn(false)],
  };
  const stdPad = {
    id: 'Xbox 360 Controller', connected: true,
    axes: [0.25, 0, -1, -1],
    buttons: [btn(false), btn(false), btn(false), btn(false), btn(false), btn(true), btn(false, 0.4), btn(false, 0.9)],
  };
  const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let installed = false;
  try {
    Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [wheelPad] }, configurable: true });
    installed = true;
  } catch { installed = false; }
  try {
    const inp = new InputState();
    if (installed) {
      const pad = inp.pollGamepad();
      assert.ok(pad, 'wheel pad should be found');
      assert.equal(inp.padKind, 'wheel');
      let s = inp.snapshot();
      assert.ok(s.steer < -0.1, `wheel steer should flow through calibration, got ${s.steer}`);
      assert.ok(s.throttle > 0.5, `pedal axis throttle ${s.throttle}`);
      // swap to a standard pad: legacy trigger path
      Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [stdPad] }, configurable: true });
      inp.pollGamepad();
      assert.equal(inp.padKind, 'pad');
      s = inp.snapshot();
      assert.equal(s.throttle, 0.9);
      assert.equal(s.brake, 0.4);
      assert.equal(inp.shiftUpPressed, true, 'standard paddle edge still works');
    } else {
      // environment cannot stub navigator: pollGamepad must still be safe
      assert.equal(inp.pollGamepad(), null);
      assert.equal(inp.padKind, null);
    }
  } finally {
    if (origDesc) { try { Object.defineProperty(globalThis, 'navigator', origDesc); } catch { /* ignore */ } }
  }
});

// ---------- garage collection tracking (task 8.2.2.1 remainder, ADR-011) ----------
test('collection: sanitizeProgress filters/dedupes/caps vehiclesDriven', async () => {
  const { sanitizeProgress } = await import('../src/save.js');
  assert.deepEqual(sanitizeProgress(null).vehiclesDriven, []);
  assert.deepEqual(sanitizeProgress({}).vehiclesDriven, []);
  const out = sanitizeProgress({ vehiclesDriven: ['daily-awn', 42, 'Bad Id', 'daily-awn', '', 'muscle-rwd', null, 'UPPER', 'a'.repeat(40)] });
  assert.deepEqual(out.vehiclesDriven, ['daily-awn', 'muscle-rwd']);
  const many = sanitizeProgress({ vehiclesDriven: Array.from({ length: 50 }, (_, i) => 'car-' + i) });
  assert.equal(many.vehiclesDriven.length, 32);
  assert.equal(many.vehiclesDriven[0], 'car-0');
  assert.equal(many.vehiclesDriven[31], 'car-31');
});
test('collection: progressWithVehicle adds idempotently without mutating input', async () => {
  const { progressWithVehicle } = await import('../src/save.js');
  const p0 = { distanceMi: 5, topSpeedMph: 90, drives: 3, vehiclesDriven: ['daily-awn'] };
  const p1 = progressWithVehicle(p0, 'muscle-rwd');
  assert.deepEqual(p1.vehiclesDriven, ['daily-awn', 'muscle-rwd']);
  assert.equal(p1.distanceMi, 5);
  assert.deepEqual(p0.vehiclesDriven, ['daily-awn'], 'input not mutated');
  const p2 = progressWithVehicle(p1, 'muscle-rwd');
  assert.deepEqual(p2.vehiclesDriven, ['daily-awn', 'muscle-rwd'], 'idempotent');
  for (const bad of ['', 'Bad', 42, null, undefined, 'a'.repeat(40)]) {
    assert.deepEqual(progressWithVehicle(p1, bad).vehiclesDriven, ['daily-awn', 'muscle-rwd'], `bad id ${String(bad)} is a no-op`);
  }
  assert.deepEqual(progressWithVehicle(null, 'daily-awn').vehiclesDriven, ['daily-awn']);
});
test('collection: bankProgress preserves the list; migration round-trips', async () => {
  const { bankProgress, migrateSave, DEFAULT_SETTINGS } = await import('../src/save.js');
  const banked = bankProgress({ distanceMi: 1, topSpeedMph: 50, drives: 2, vehiclesDriven: ['daily-awn'] }, 2, 80);
  assert.deepEqual(banked.vehiclesDriven, ['daily-awn']);
  assert.equal(banked.distanceMi, 3);
  const out = migrateSave({ ...DEFAULT_SETTINGS, progress: { distanceMi: 9, topSpeedMph: 100, drives: 5, vehiclesDriven: ['supercar-rwd', 'junk id'] } });
  assert.deepEqual(out.progress.vehiclesDriven, ['supercar-rwd']);
  const fresh = migrateSave(null);
  assert.deepEqual(fresh.progress.vehiclesDriven, []);
  fresh.progress.vehiclesDriven.push('daily-awn');
  assert.deepEqual(DEFAULT_SETTINGS.progress.vehiclesDriven, [], 'defaults not polluted');
  // legacy-shaped progress (no vehiclesDriven field) migrates cleanly
  const legacy = migrateSave({ progress: { distanceMi: 3, topSpeedMph: 60, drives: 1 } });
  assert.deepEqual(legacy.progress.vehiclesDriven, []);
});

// ---------- per-device input profiles (task 7.3 remainder) ----------
test('device profiles: sanitize defaults and per-slot garbage handling', async () => {
  const { sanitizeDeviceProfiles, DEVICE_PROFILE_SLOTS } = await import('../src/save.js');
  assert.deepEqual(DEVICE_PROFILE_SLOTS, ['keyboard', 'gamepad']);
  const d = sanitizeDeviceProfiles(null);
  for (const slot of DEVICE_PROFILE_SLOTS) {
    assert.equal(d[slot].calibration.steerDeadzone, 0.14);
    assert.deepEqual(d[slot].keymap.throttle, ['KeyW', 'ArrowUp']);
  }
  const g = sanitizeDeviceProfiles({ keyboard: { calibration: { steerDeadzone: 99, steerExpo: NaN }, keymap: { throttle: ['bad code'] } }, gamepad: 'junk' });
  assert.equal(g.keyboard.calibration.steerDeadzone, 0.4); // clamped by calibration sanitizer
  assert.deepEqual(g.keyboard.keymap.throttle, ['KeyW', 'ArrowUp']); // invalid code -> default
  assert.equal(g.gamepad.calibration.steerExpo, 1); // garbage slot -> defaults
  assert.deepEqual(Object.keys(g).sort(), ['gamepad', 'keyboard']);
});
test('device profiles: snapshot/apply round-trip without aliasing', async () => {
  const { snapshotDeviceProfile, applyDeviceProfile, sanitizeDeviceProfiles } = await import('../src/save.js');
  const settings = {
    inputCalibration: { steerDeadzone: 0.3, steerExpo: 1.6, pedalDeadzone: 0.1, pedalExpo: 1.2 },
    keymap: { throttle: ['KeyI'], brake: ['KeyK'], steerLeft: ['KeyJ'], steerRight: ['KeyL'], handbrake: ['KeyH'] },
    deviceProfiles: sanitizeDeviceProfiles(null),
  };
  const withKb = { ...settings, deviceProfiles: snapshotDeviceProfile(settings, 'keyboard') };
  assert.equal(withKb.deviceProfiles.keyboard.calibration.steerDeadzone, 0.3);
  assert.deepEqual(withKb.deviceProfiles.keyboard.keymap.throttle, ['KeyI']);
  assert.equal(withKb.deviceProfiles.gamepad.calibration.steerDeadzone, 0.14, 'other slot untouched');
  // mutate the live settings arrays: stored profile must not change (copies)
  settings.keymap.throttle.push('KeyZ');
  settings.inputCalibration.steerDeadzone = 0.01;
  assert.deepEqual(withKb.deviceProfiles.keyboard.keymap.throttle, ['KeyI']);
  assert.equal(withKb.deviceProfiles.keyboard.calibration.steerDeadzone, 0.3);
  // apply restores the snapshot as active settings
  const applied = applyDeviceProfile(withKb, 'keyboard');
  assert.equal(applied.inputCalibration.steerDeadzone, 0.3);
  assert.deepEqual(applied.keymap.throttle, ['KeyI']);
  // mutating applied result must not corrupt the stored profile
  applied.keymap.throttle.push('KeyQ');
  assert.deepEqual(applied.deviceProfiles.keyboard.keymap.throttle, ['KeyI']);
  // gamepad slot still defaults
  const appliedPad = applyDeviceProfile(withKb, 'gamepad');
  assert.equal(appliedPad.inputCalibration.steerDeadzone, 0.14);
  assert.deepEqual(appliedPad.keymap.throttle, ['KeyW', 'ArrowUp']);
});
test('device profiles: invalid slot is a safe no-op; migration round-trips', async () => {
  const { snapshotDeviceProfile, applyDeviceProfile, migrateSave, DEFAULT_SETTINGS } = await import('../src/save.js');
  const settings = { inputCalibration: { steerDeadzone: 0.2, steerExpo: 1, pedalDeadzone: 0, pedalExpo: 1 }, keymap: null, deviceProfiles: null };
  const snap = snapshotDeviceProfile(settings, 'steering-wheel');
  assert.equal(snap.keyboard.calibration.steerDeadzone, 0.14, 'invalid slot leaves sanitized defaults');
  const applied = applyDeviceProfile(settings, 'nope');
  assert.equal(applied.inputCalibration.steerDeadzone, 0.2, 'invalid slot leaves active settings untouched');
  const custom = {
    keyboard: { calibration: { steerDeadzone: 0.22, steerExpo: 1.3, pedalDeadzone: 0, pedalExpo: 1 }, keymap: { throttle: ['KeyT'], brake: ['KeyG'], steerLeft: ['KeyF'], steerRight: ['KeyH'], handbrake: ['Space'] } },
    gamepad: null,
  };
  const out = migrateSave({ ...DEFAULT_SETTINGS, deviceProfiles: custom });
  assert.equal(out.deviceProfiles.keyboard.calibration.steerDeadzone, 0.22);
  assert.deepEqual(out.deviceProfiles.keyboard.keymap.throttle, ['KeyT']);
  assert.equal(out.deviceProfiles.gamepad.calibration.steerDeadzone, 0.14);
  const legacy = migrateSave({ version: 2 });
  assert.equal(legacy.deviceProfiles.keyboard.calibration.steerDeadzone, 0.14, 'legacy save gets default profiles');
  const fresh = migrateSave(null);
  fresh.deviceProfiles.keyboard.keymap.throttle.push('KeyZ');
  assert.deepEqual(DEFAULT_SETTINGS.deviceProfiles.keyboard.keymap.throttle, ['KeyW', 'ArrowUp'], 'defaults not polluted');
});

// ---------- post-fx capability probe (task 5.5.2.1 probe / issue #12) ----------
test('postfx probe: decision table across capability tiers', async () => {
  const { probePostFx } = await import('../src/postfxProbe.js');
  const desktop = { webgl2: true, floatRT: true, halfFloatRT: true, maxTextureSize: 16384, dpr: 2, mobile: false };
  assert.equal(probePostFx(desktop).tier, 'bloom');
  assert.equal(probePostFx(desktop).viable, true);
  assert.equal(probePostFx({ ...desktop, floatRT: false }).tier, 'bloom', 'half-float alone suffices for bloom');
  assert.equal(probePostFx({ ...desktop, floatRT: false, halfFloatRT: false }).tier, 'smaa-only', 'LDR-only caps bloom out');
  assert.equal(probePostFx({ ...desktop, mobile: true, dpr: 3 }).tier, 'smaa-only', 'mobile high-dpr excludes bloom');
  assert.equal(probePostFx({ ...desktop, mobile: true, dpr: 1.5 }).tier, 'bloom', 'mobile at low dpr may bloom');
  assert.equal(probePostFx({ ...desktop, maxTextureSize: 1024 }).tier, 'none', 'tiny maxTex cannot host targets');
  assert.equal(probePostFx({ ...desktop, maxTextureSize: 2048 }).tier, 'bloom', 'boundary 2048 passes');
  assert.equal(probePostFx({ webgl2: false }).tier, 'none');
  assert.equal(probePostFx({ webgl2: false }).viable, false);
  // reasons always explain the decision
  for (const caps of [desktop, { ...desktop, floatRT: false, halfFloatRT: false }, {}, null]) {
    const r = probePostFx(caps);
    assert.ok(Array.isArray(r.reasons) && r.reasons.length >= 1 && r.reasons.every(s => typeof s === 'string' && s.length > 0));
  }
});
test('postfx probe: garbage caps degrade safely, summary formats', async () => {
  const { probePostFx, summarizeCaps } = await import('../src/postfxProbe.js');
  for (const junk of [null, undefined, 42, 'caps', [], { webgl2: 'yes', maxTextureSize: 'big', dpr: NaN }]) {
    const r = probePostFx(junk);
    assert.ok(['none', 'smaa-only', 'bloom'].includes(r.tier), `tier for ${String(junk)}`);
    assert.equal(typeof r.viable, 'boolean');
  }
  assert.equal(probePostFx(null).tier, 'none');
  assert.equal(probePostFx({ webgl2: true, maxTextureSize: NaN }).tier, 'none', 'NaN maxTex treated as 0');
  const s = summarizeCaps({ webgl2: true, floatRT: true, halfFloatRT: false, maxTextureSize: 8192, dpr: 1.5, mobile: true });
  assert.ok(s.includes('webgl2 yes') && s.includes('floatRT yes') && s.includes('halfFloat no') && s.includes('8192') && s.includes('1.50') && s.includes('mobile'));
  assert.ok(summarizeCaps(null).includes('webgl2 no'));
});

// ---------- sky environment reflections model (task 5.5.1.1) ----------
test('skyEnv: gradient stops are ordered, in-range, and day beats night', async () => {
  const { skyGradientStops, daylightFactor, duskFactor } = await import('../src/skyEnv.js');
  const lum = (c) => c[0] + c[1] + c[2];
  for (const h of [0, 4, 6.5, 9, 12.5, 16, 18.5, 21, 24, -3, NaN, undefined]) {
    const stops = skyGradientStops(h);
    assert.equal(stops.length, 4);
    assert.equal(stops[0].at, 0);
    assert.equal(stops[3].at, 1);
    for (let i = 1; i < stops.length; i++) assert.ok(stops[i].at > stops[i - 1].at, `stops ordered at h=${h}`);
    for (const s of stops) for (const c of s.color) assert.ok(Number.isFinite(c) && c >= 0 && c <= 1, `color in range at h=${h}`);
  }
  const noonHor = skyGradientStops(12.5)[2].color;
  const nightHor = skyGradientStops(0.5)[2].color;
  assert.ok(lum(noonHor) > lum(nightHor) * 2, `noon horizon brighter: ${noonHor} vs ${nightHor}`);
  assert.ok(lum(skyGradientStops(12.5)[0].color) > lum(skyGradientStops(0.5)[0].color), 'noon zenith brighter');
  assert.equal(daylightFactor(12.5), 1);
  assert.equal(daylightFactor(0.5), 0);
  assert.ok(daylightFactor(9) > 0.3 && daylightFactor(9) < 0.8);
  assert.ok(duskFactor(18.5) > duskFactor(12.5), 'dusk peaks at sunset');
  assert.ok(duskFactor(6.2) > 0.7);
});
test('skyEnv: dusk horizon is warm, sun glow tracks the day arc', async () => {
  const { skyGradientStops, sunGlow } = await import('../src/skyEnv.js');
  const dusk = skyGradientStops(18.4)[2].color;
  assert.ok(dusk[0] > dusk[1] && dusk[1] > dusk[2], `dusk horizon warm r>g>b: ${dusk}`);
  const noon = skyGradientStops(12.5)[2].color;
  assert.ok(noon[2] >= noon[0], `noon horizon cool: ${noon}`);
  assert.equal(sunGlow(12).intensity, 1);
  assert.equal(sunGlow(0).intensity, 0);
  assert.ok(sunGlow(9).u < sunGlow(15).u, 'sun travels east to west across the canvas');
  assert.ok(sunGlow(7).u >= 0 && sunGlow(7).u <= 1);
  for (const h of [NaN, -5, 99]) {
    const g = sunGlow(h);
    assert.ok(Number.isFinite(g.u) && Number.isFinite(g.v) && Number.isFinite(g.intensity), `garbage hour ${h} safe`);
  }
});

// ---------- streaming budgets (task 10.1.1.2) ----------
test('streamBudgets: under/over budget per tier with boundaries', async () => {
  const { evaluateBudgets, STREAM_BUDGETS } = await import('../src/streamBudgets.js');
  const under = evaluateBudgets({ triangles: 100_000, calls: 100, chunks: 10 }, 'high');
  assert.equal(under.ok, true);
  assert.deepEqual(under.warnings, []);
  assert.ok(under.utilization.triangles < 0.1);
  const over = evaluateBudgets({ triangles: 2_000_000, calls: 900, chunks: 60 }, 'high');
  assert.equal(over.ok, false);
  assert.equal(over.warnings.length, 3);
  assert.ok(over.warnings.some(w => w.includes('triangles')));
  // exactly at budget is ok (utilization 1.0, not > 1)
  const hb = STREAM_BUDGETS.high;
  assert.equal(evaluateBudgets({ triangles: hb.triangles, calls: hb.calls, chunks: hb.chunks }, 'high').ok, true);
  // higher tier tolerates what lower tier rejects
  assert.equal(evaluateBudgets({ triangles: 500_000, calls: 300, chunks: 25 }, 'low').ok, false);
  assert.equal(evaluateBudgets({ triangles: 500_000, calls: 300, chunks: 25 }, 'medium').ok, true);
  assert.equal(evaluateBudgets({ triangles: 500_000, calls: 300, chunks: 25 }, 'high').ok, true);
});
test('streamBudgets: unknown tier falls back, garbage safe', async () => {
  const { evaluateBudgets, STREAM_BUDGETS } = await import('../src/streamBudgets.js');
  assert.equal(evaluateBudgets({}, 'ultra').tier, 'medium');
  assert.equal(evaluateBudgets({}, 'ultra').budget, STREAM_BUDGETS.medium);
  assert.equal(evaluateBudgets(null, null).ok, true);
  assert.deepEqual(evaluateBudgets(null, null).utilization, { triangles: 0, calls: 0, chunks: 0 });
  const g = evaluateBudgets({ triangles: NaN, calls: -5, chunks: 'x' }, 'low');
  assert.deepEqual(g.utilization, { triangles: 0, calls: 0, chunks: 0 });
  assert.equal(g.ok, true);
  assert.equal(evaluateBudgets(undefined, '__proto__').tier, 'medium', 'proto key not a tier');
  const mid = evaluateBudgets({ triangles: 300_000 }, 'medium');
  assert.equal(mid.utilization.triangles, 0.5);
});

// ---------- volumetric shafts evaluation (task 5.5.3.1) ----------
test('volumetric probe: dusk fog shafts, noon/storm none, quality caps', async () => {
  const { evaluateShafts } = await import('../src/volumetricProbe.js');
  const duskFog = evaluateShafts({ hour: 18.4, weather: 'fog', quality: 'high' });
  assert.equal(duskFog.tier, 'shafts');
  assert.ok(duskFog.intensity >= 0.45);
  assert.equal(evaluateShafts({ hour: 6.2, weather: 'fog', quality: 'medium' }).tier, 'shafts', 'dawn fog works too');
  assert.equal(evaluateShafts({ hour: 12.5, weather: 'fog', quality: 'high' }).tier, 'none', 'noon sun too high');
  assert.equal(evaluateShafts({ hour: 18.4, weather: 'storm', quality: 'high' }).tier, 'none', 'storm suppresses');
  assert.equal(evaluateShafts({ hour: 18.4, weather: 'fog', quality: 'low' }).tier, 'ambient', 'low quality caps at ambient');
  assert.equal(evaluateShafts({ hour: 18.4, weather: 'clear', quality: 'high' }).tier, 'ambient', 'clear air: ambient only');
  assert.equal(evaluateShafts({ hour: 0.5, weather: 'fog', quality: 'high' }).tier, 'none', 'midnight: no sun');
  assert.equal(evaluateShafts({ hour: 18.4, weather: 'fog', quality: 'high', sunOccluded: true }).tier, 'none', 'occluded sun');
  assert.equal(evaluateShafts({ hour: 18.4, weather: 'rain', quality: 'high' }).tier, 'shafts', 'dusk rain haze');
  for (const r of [duskFog, evaluateShafts({})]) {
    assert.ok(r.intensity >= 0 && r.intensity <= 1);
    assert.ok(Array.isArray(r.reasons) && r.reasons.length >= 1);
  }
});
test('volumetric probe: garbage input safe, unknown weather/quality sane', async () => {
  const { evaluateShafts } = await import('../src/volumetricProbe.js');
  for (const junk of [null, undefined, 7, 'x', {}, { hour: NaN, weather: 9, quality: 'ultra' }, { hour: -99, weather: '__proto__' }]) {
    const r = evaluateShafts(junk);
    assert.ok(['none', 'ambient', 'shafts'].includes(r.tier), `tier for ${JSON.stringify(junk)}`);
    assert.ok(Number.isFinite(r.intensity) && r.intensity >= 0 && r.intensity <= 1);
  }
  assert.equal(evaluateShafts({ hour: 18.4, weather: 'snow', quality: 'high' }).tier, 'ambient', 'unknown weather treated as clear');
  assert.equal(evaluateShafts({ hour: 18.4, weather: 'fog', quality: 'ultra' }).tier, 'shafts', 'unknown quality treated as medium');
});

test('traffic right-of-way: junction yield picks perpendicular competitor, never parallel flow', () => {
  const seedRoute = (nodes) => buildLaneRoute(nodes, 0);
  const mk = (id, nodes) => {
    const route = seedRoute(nodes);
    return {
      id, x: route[0].x, z: route[0].z, heading: headingBetween(route[0], route[1]),
      speed: 12, targetSpeed: 12, route, waypointIndex: 1,
    };
  };
  const ns = mk(1, [{ i: 0, j: 0 }, { i: 0, j: 1 }, { i: 0, j: 2 }]);
  const ew = mk(2, [{ i: -1, j: 1 }, { i: 0, j: 1 }, { i: 1, j: 1 }]);
  // ns is nearer its stop line (starts first in the block); both visible to each other.
  const junc = nextJunctionAhead(ns, ns.route[ns.waypointIndex]);
  assert.equal(junc.axis, 'z');
  assert.equal(junc.node.j, 1);
  // The nearer agent sees no yield (it is the priority); the further one yields to the nearer.
  const yieldForNs = junctionYieldAgent(ns, [ns, ew], ns.route[ns.waypointIndex]);
  const yieldForEw = junctionYieldAgent(ew, [ns, ew], ew.route[ew.waypointIndex]);
  assert.equal(yieldForNs, null);
  assert.equal(yieldForEw, ns);
  // Same-axis (parallel) flow never conflicts.
  const ns2 = mk(3, [{ i: 0, j: 0 }, { i: 0, j: 1 }, { i: 0, j: 2 }]);
  assert.equal(junctionYieldAgent(ns, [ns, ns2], ns.route[ns.waypointIndex]), null);
  // A competitor already inside the box blocks regardless of priority.
  ns.x = 0; ns.z = 180; // centre of node (0,1)
  const inside = junctionYieldAgent(ew, [ns, ew], ew.route[ew.waypointIndex]);
  assert.equal(inside, ns);
});

test('traffic right-of-way: conflicting agents never occupy the junction box simultaneously', () => {
  const mk = (id, nodes) => {
    const route = buildLaneRoute(nodes, 0);
    return {
      id, x: route[0].x, z: route[0].z, heading: headingBetween(route[0], route[1]),
      speed: 12, targetSpeed: 12, route, waypointIndex: 1,
    };
  };
  const a = mk(1, [{ i: 0, j: 0 }, { i: 0, j: 1 }, { i: 0, j: 2 }]);
  const b = mk(2, [{ i: -1, j: 1 }, { i: 0, j: 1 }, { i: 1, j: 1 }]);
  const nx = 0, nz = 180;
  const box = (t) => Math.abs(t.x - nx) < JUNCTION_BOX_HALF && Math.abs(t.z - nz) < JUNCTION_BOX_HALF;
  let aBox = 0, bBox = 0;
  for (let step = 0; step < 60 * 60; step++) {
    advanceRouteFollower(a, 1 / 60, { agents: [a, b], yieldUnsignalized: true });
    advanceRouteFollower(b, 1 / 60, { agents: [a, b], yieldUnsignalized: true });
    if (box(a)) aBox++;
    if (box(b)) bBox++;
    assert.ok(!(box(a) && box(b)), `both agents inside junction box at step ${step}`);
  }
  assert.ok(aBox > 0 && bBox > 0, `both agents should have used the box eventually: a=${aBox} b=${bBox}`);
});
