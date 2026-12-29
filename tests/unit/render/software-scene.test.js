import test from 'node:test';
import assert from 'node:assert/strict';

import { encodePNG } from '../../../scripts/lib/framebuffer.mjs';
import { createPreviewState, renderSoftwareScene } from '../../../scripts/lib/software-scene.mjs';

test('preview state repeats the real world and vehicle simulation deterministically', () => {
  const options = { seed: 1776, weather: 'clear', simulationSeconds: 0.5 };
  const a = createPreviewState(options);
  const b = createPreviewState(options);
  const fields = (state) => [
    state.world.seed,
    state.player.spec.id,
    state.player.x,
    state.player.y,
    state.player.z,
    state.player.vz,
    state.player.gear,
    state.traffic.vehicles.map((vehicle) => [vehicle.id, vehicle.x, vehicle.z]),
  ];
  assert.deepEqual(fields(a), fields(b));
  assert.equal(a.player.spec.id, 'muscle-v8');
  assert.ok(a.player.z > 100, 'the fixed-step driver should advance along the road');
  assert.equal(a.player.surface, 'asphalt');
  assert.equal(a.simulationSteps, 60);
});

test('software preview produces identical PNG bytes for identical state and size', () => {
  const state = createPreviewState({ simulationSeconds: 0.25 });
  const a = renderSoftwareScene(state, { width: 320, height: 180 });
  const b = renderSoftwareScene(state, { width: 320, height: 180 });
  assert.equal(a.width, 320);
  assert.equal(a.height, 180);
  assert.deepEqual(encodePNG(a), encodePNG(b));
});
