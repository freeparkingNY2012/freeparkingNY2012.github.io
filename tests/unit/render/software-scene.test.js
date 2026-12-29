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

test('software scene avoids screen-filling white or black slabs', () => {
  const fb = renderSoftwareScene(createPreviewState({ simulationSeconds: 0 }), { width: 320, height: 180 });
  let white = 0;
  let black = 0;
  for (let i = 0; i < fb.data.length; i += 4) {
    const [r, g, b] = fb.data.subarray(i, i + 3);
    if (r > 245 && g > 245 && b > 245) white++;
    if (r < 5 && g < 5 && b < 5) black++;
  }
  const pixels = fb.width * fb.height;
  assert.ok(white < pixels * 0.5, `white pixels cover ${white}/${pixels}`);
  assert.ok(black < pixels * 0.5, `black pixels cover ${black}/${pixels}`);
});

test('weather fog changes the rendered scene deterministically', () => {
  const clear = renderSoftwareScene(createPreviewState({ weather: 'clear', simulationSeconds: 0 }), { width: 320, height: 180 });
  const fogA = renderSoftwareScene(createPreviewState({ weather: 'fog', simulationSeconds: 0 }), { width: 320, height: 180 });
  const fogB = renderSoftwareScene(createPreviewState({ weather: 'fog', simulationSeconds: 0 }), { width: 320, height: 180 });
  assert.notDeepEqual(clear.data, fogA.data);
  assert.deepEqual(fogA.data, fogB.data);
});
