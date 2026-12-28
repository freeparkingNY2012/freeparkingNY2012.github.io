import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed } from '../src/core/rng.js';
import { createFixedLoop } from '../src/core/fixedLoop.js';
import { createStorage } from '../src/core/storage.js';
import { createRoadGraph } from '../src/world/roadGraph.js';
import { createTerrain } from '../src/world/terrain.js';
import { createChunkManager } from '../src/world/chunks.js';
import { VEHICLES, createVehicleState } from '../src/vehicle/state.js';
import { stepVehicle } from '../src/vehicle/physics.js';
import { createTrafficSystem } from '../src/world/traffic.js';
import { createAudioEngine } from '../src/audio/engine.js';
import { createFrameBenchmark } from '../src/core/benchmark.js';

test('RNG determinism: same seed yields identical sequence', () => {
  const a = createRng('USA-ROUTE-66');
  const b = createRng('USA-ROUTE-66');
  for (let i = 0; i < 10; i++) {
    assert.equal(a.next(), b.next());
  }
  assert.notEqual(hashSeed('seed-a'), hashSeed('seed-b'));
});

test('Fixed loop steps consistently regardless of frame rate', () => {
  let a = 0;
  let b = 0;
  const loopA = createFixedLoop({ hz: 120, step: (dt) => { a += dt; } });
  const loopB = createFixedLoop({ hz: 120, step: (dt) => { b += dt; } });
  for (let i = 0; i < 60; i++) loopA.advance(1 / 60);
  for (let i = 0; i < 30; i++) loopB.advance(1 / 30);
  assert.equal(loopA.steps, 120);
  assert.equal(loopB.steps, 120);
  assert.ok(Math.abs(a - b) < 1e-9);
});

test('Storage save/load round-trip with defaults', () => {
  const st = createStorage();
  const initial = st.load();
  assert.equal(initial.version, 1);
  st.save({ ...initial, seed: 'TEST-SEED', units: 'kmh' });
  const reloaded = st.load();
  assert.equal(reloaded.seed, 'TEST-SEED');
  assert.equal(reloaded.units, 'kmh');
});

test('Road graph is deterministic and single source of truth', () => {
  const g1 = createRoadGraph('I-95');
  const g2 = createRoadGraph('I-95');
  assert.deepEqual(g1.sample(-250), g2.sample(-250));
  const r = g1.sample(0);
  assert.equal(g1.querySurface(r.x, 0).surface, 'asphalt');
  assert.equal(g1.querySurface(r.x + g1.halfWidth + 1.5, 0).surface, 'gravel');
  assert.equal(g1.querySurface(r.x + 30, 0).surface, 'dirt');
});

test('Terrain flattens along road corridor', () => {
  const g = createRoadGraph('I-80');
  const t = createTerrain(g);
  const r = g.sample(-100);
  assert.ok(Math.abs(t.heightAt(r.x, -100) - r.y) < 0.2);
});

test('Chunk manager loads ahead and unloads behind', () => {
  const loaded = new Set();
  const cm = createChunkManager({
    ahead: 2,
    behind: 1,
    onLoad: (i) => loaded.add(i),
    onUnload: (i) => loaded.delete(i),
  });
  cm.update(0, -1);
  assert.ok(loaded.has(0) && loaded.has(-2) && loaded.has(1));
  cm.update(-600, -1);
  assert.ok(!loaded.has(0));
  assert.ok(loaded.has(-5));
});

test('Vehicle accelerates, brakes to stop, and stays finite', () => {
  const g = createRoadGraph('I-10');
  const v = createVehicleState(VEHICLES['sedan-gt'], { x: g.sample(0).x, y: 0, z: 0, yaw: 0 });
  for (let i = 0; i < 240; i++) stepVehicle(v, { throttle: 1, brake: 0, steer: 0 }, 1 / 120, g);
  assert.ok(v.speed > 5, `expected forward speed > 5, got ${v.speed}`);
  assert.ok(v.z < 0, 'expected forward travel along -Z');
  for (let i = 0; i < 360; i++) stepVehicle(v, { throttle: 0, brake: 1, steer: 0 }, 1 / 120, g);
  assert.ok(Math.abs(v.speed) < 0.5, `expected stopped, got ${v.speed}`);
  assert.ok(Number.isFinite(v.x) && Number.isFinite(v.z));
});

test('Traffic system advances along road graph and handles recycling', () => {
  const g = createRoadGraph('I-95');
  const v = createVehicleState(VEHICLES['sedan-gt'], { x: g.sample(0).x, y: 0, z: 0, yaw: 0 });
  const traffic = createTrafficSystem(g, 8);
  assert.equal(traffic.cars.length, 8);
  const z0 = traffic.cars[0].z;
  traffic.update(1.0, v);
  assert.notEqual(traffic.cars[0].z, z0);
});

test('Audio engine falls back silently in Node without throwing', () => {
  const audio = createAudioEngine();
  assert.equal(audio.start(), false);
  audio.setMuted(true);
  assert.equal(audio.isMuted(), true);
  audio.update({ speed: 20, rpm: 3000, throttle: 0.5, latG: 0, handbrake: 0, surface: 'asphalt' }, false);
  audio.destroy();
});

test('Frame benchmark calculates real percentiles and recommendation', () => {
  const b = createFrameBenchmark(20);
  for (let i = 0; i < 20; i++) b.record(8.0);
  const st = b.stats();
  assert.equal(st.count, 20);
  assert.ok(st.avgMs > 7.9 && st.avgMs < 8.1);
  assert.equal(st.recommended, 'high');
});
