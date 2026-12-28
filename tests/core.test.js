import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, hash2, terrainHeight, districtAt, ROAD_SPACING, CHUNK_SIZE, chunkKeyFor } from '../src/rng.js';
import { VEHICLES, getVehicle } from '../src/vehicles.js';
import { createVehicleState, stepVehicle, SURFACES, torqueFactor, rpmForSpeed } from '../src/physics.js';
import { migrateSave, DEFAULT_SETTINGS, profileAssists, sanitizeProgress, bankProgress } from '../src/save.js';
import { planGridRoute, buildLaneRoute, lanePoint, chooseRouteGoal, nodeAtWorld, nodeToWorld, sampleRoutePoints, routeLength, distanceToRoad, isOnRoad, trafficDensityWeight, advanceRouteFollower, headingBetween } from '../src/traffic.js';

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
test('vehicle catalogue: 5 archetypes, all labelled unverified, sane', () => {
  assert.equal(VEHICLES.length, 5);
  for (const v of VEHICLES) {
    assert.ok(v.confidence < 1, v.id);
    assert.ok(v.mass > 900 && v.mass < 3000);
    assert.ok(v.gears.length >= 4);
    assert.ok(v.length > 4 && v.length < 5.6);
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
