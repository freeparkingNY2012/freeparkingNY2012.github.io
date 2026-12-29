import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { mulberry32 } from '../src/core/prng.js';
import { createDefaultSettings } from '../src/core/config.js';
import { WorldGenerator } from '../src/world/world-gen.js';
import { TrafficManager } from '../src/world/traffic.js';
import { VEHICLES, getVehicleById } from '../src/physics/vehicles.js';
import { computeSurfaceGrip } from '../src/physics/surface.js';
import { computeStaticAxleLoads, VehicleDynamics } from '../src/physics/dynamics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test('PRNG is deterministic for identical seeds', () => {
  const a = mulberry32(1776);
  const b = mulberry32(1776);
  for (let i = 0; i < 10; i++) {
    assert.equal(a(), b());
  }
  const c = mulberry32(2026);
  assert.notEqual(mulberry32(1776)(), c());
});

test('WorldGenerator is deterministic and road centerline matches terrain height', () => {
  const w1 = new WorldGenerator(4242);
  const w2 = new WorldGenerator(4242);
  for (const z of [-200, 0, 120, 640]) {
    const x1 = w1.getRoadCenterX(z);
    assert.equal(x1, w2.getRoadCenterX(z));
    assert.equal(w1.getRoadElevation(z), w2.getRoadElevation(z));
    assert.equal(w1.getTerrainHeight(x1, z), w1.getRoadElevation(z));
    assert.equal(w1.getSurfaceAt(x1, z).surface, 'asphalt');
  }
});

test('Vehicle catalog has required provenance and physical bounds', () => {
  assert.ok(VEHICLES.length >= 5);
  for (const v of VEHICLES) {
    assert.ok(v.id && v.name && v.category && v.provenance && v.confidence);
    assert.ok(v.massKg > 800 && v.massKg < 3000);
    assert.ok(v.frontWeightRatio > 0.3 && v.frontWeightRatio < 0.7);
    assert.ok(v.peakTorqueNm > 100 && v.redlineRpm > 4000);
  }
});

test('Static axle loads sum to total vehicle weight', () => {
  const spec = getVehicleById('muscle-v8');
  const { totalWeightN, frontLoadN, rearLoadN } = computeStaticAxleLoads(spec);
  assert.ok(Math.abs(frontLoadN + rearLoadN - totalWeightN) < 1e-6);
});

test('Acceleration transfers load rearward and braking transfers load forward', () => {
  const world = new WorldGenerator(1776);
  const settings = createDefaultSettings();
  const v = new VehicleDynamics(getVehicleById('muscle-v8'));
  const z = 0;
  v.reset(world.getRoadCenterX(z), world.getRoadElevation(z), z, 0);

  for (let i = 0; i < 60; i++) {
    v.step(1 / 120, { throttle: 1, brake: 0, steer: 0, handbrake: false }, world, settings, 1.0, 1.0);
  }
  assert.ok(v.vz > 1.0, 'Vehicle should accelerate forward');
  assert.ok(v.rearLoadN > v.staticRearLoadN, 'Rear axle load should increase under acceleration');

  for (let i = 0; i < 20; i++) {
    v.step(1 / 120, { throttle: 0, brake: 1, steer: 0, handbrake: false }, world, settings, 1.0, 1.0);
  }
  assert.ok(v.frontLoadN > v.staticFrontLoadN, 'Front axle load should increase under braking');
});

test('Surface grip reduces in rain and off-road', () => {
  const dryAsphalt = computeSurfaceGrip(1.0, 1.0, 1.0, 1.0);
  const wetAsphalt = computeSurfaceGrip(1.0, 0.72, 1.0, 1.0);
  const dryGrass = computeSurfaceGrip(0.68, 1.0, 1.0, 1.0);
  assert.ok(wetAsphalt < dryAsphalt);
  assert.ok(dryGrass < dryAsphalt);
});

test('TrafficManager resolves collisions and triggers/clears police pursuit', () => {
  const world = new WorldGenerator(1776);
  const traffic = new TrafficManager(world, 1776, 8);
  const police = traffic.vehicles.find((v) => v.isPolice);
  assert.ok(police, 'Traffic should include at least one police vehicle');

  // Test speeding past police triggers pursuit
  traffic.update(0.016, police.z - 20, 105, police.x);
  assert.equal(traffic.pursuitActive, true, 'Speeding near police should trigger pursuit');

  // Slowing down clears pursuit
  traffic.update(0.016, police.z - 20, 45, police.x);
  assert.equal(traffic.pursuitActive, false, 'Slowing below limit should clear pursuit');

  // Test collision bounce & velocity damping
  const v = new VehicleDynamics(getVehicleById('muscle-v8'));
  v.reset(police.x + 0.5, police.y, police.z, 0);
  v.vz = 30;
  const hit = traffic.resolvePlayerCollisions(v);
  assert.equal(hit, true, 'Overlapping vehicle should register collision');
  assert.ok(v.vz < 30, 'Collision should damp forward velocity');
});

test('Standalone HTML artifact has zero WASM and zero external runtime deps', () => {
  const htmlPath = path.join(rootDir, 'dist/drive-america.html');
  assert.ok(fs.existsSync(htmlPath), 'dist/drive-america.html must exist');
  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.ok(html.length > 5000, 'Artifact should be non-trivial');
  assert.equal(/WebAssembly|\.wasm\b/i.test(html), false, 'Must not reference WebAssembly or .wasm');
  assert.equal(/<script[^>]+src=/i.test(html), false, 'Must not use external <script src>');
  assert.equal(/<link[^>]+href=/i.test(html), false, 'Must not use external <link href>');
  assert.equal(/https?:\/\//i.test(html), false, 'Must not contain external http(s) runtime URLs');
  const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(inlineScript, 'Artifact should contain an inline script');
  assert.doesNotThrow(() => new Function(inlineScript[1]), 'Inline bundle should be syntactically valid JavaScript');
});

console.log(`\nAll ${passed} tests passed.`);
