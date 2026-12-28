import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCockpit } from '../src/cockpitMesh.js';

const SPEC = { width: 1.84, length: 4.45, height: 1.35 };

test('cockpit shell builds with needles, wheel and dash', () => {
  const cp = buildCockpit(SPEC);
  assert.equal(cp.name, 'cockpit');
  assert.ok(cp.userData.speedNeedle, 'speed needle present');
  assert.ok(cp.userData.rpmNeedle, 'rpm needle present');
  assert.ok(cp.userData.wheel, 'steering wheel present');
  assert.ok(cp.userData.dash, 'dashboard present');
  // Needles pivot at gauge center: geometry must extend along local +Y
  assert.ok(cp.userData.speedNeedle.geometry.parameters.height > 0);
  // Steering wheel has a rim torus and three spokes + hub + stalk = 6 children
  assert.equal(cp.userData.wheel.children.length, 6);
  // Gauges, dash slab, pad, glovebox, red arc, caps, stalk: decent part count
  assert.ok(cp.children.length >= 6);
});

test('cockpit scales with vehicle dims without NaN', () => {
  for (const spec of [
    { width: 1.7, length: 3.8, height: 1.2 },
    { width: 1.95, length: 5.1, height: 1.5 },
  ]) {
    const cp = buildCockpit(spec);
    cp.updateMatrixWorld(true);
    let finite = true;
    cp.traverse((o) => { if (o.position && !Number.isFinite(o.position.x + o.position.y + o.position.z)) finite = false; });
    assert.ok(finite, 'all node positions finite');
  }
});
