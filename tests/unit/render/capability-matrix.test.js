import test from 'node:test';
import assert from 'node:assert/strict';

import { detectCapabilities, getQualityPresetConfig } from '../../../src/render/capability-matrix.js';

test('capability detection recommends ultra on high-end WebGL2/WebGPU hardware', () => {
  const caps = detectCapabilities({
    hasWebGPU: true,
    hasWebGL2: true,
    maxTextureSize: 16384,
    maxAnisotropy: 16,
    hardwareConcurrency: 12,
    deviceMemoryGb: 16,
  });
  assert.equal(caps.recommendedTier, 'ultra');
  assert.equal(caps.rendererBackend, 'webgl2');
});

test('capability detection falls back to low when WebGL2 is unavailable', () => {
  const caps = detectCapabilities({ hasWebGPU: false, hasWebGL2: false, maxTextureSize: 0 });
  assert.equal(caps.recommendedTier, 'low');
  assert.equal(caps.rendererBackend, 'unsupported');
});

test('quality preset configs scale draw distance monotonically', () => {
  const low = getQualityPresetConfig('low');
  const med = getQualityPresetConfig('medium');
  const high = getQualityPresetConfig('high');
  const ultra = getQualityPresetConfig('ultra');
  assert.ok(low.drawSegmentsAhead < med.drawSegmentsAhead);
  assert.ok(med.drawSegmentsAhead < high.drawSegmentsAhead);
  assert.ok(high.drawSegmentsAhead < ultra.drawSegmentsAhead);
});
