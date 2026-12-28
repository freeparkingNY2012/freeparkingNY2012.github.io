import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { probeRequested, cleanAdapterInfo, cleanLimits } from '../tools/webgpu-probe.js';

test('WebGPU probe is opt-in and requires the explicit run flag', () => {
  assert.equal(probeRequested('?run=1'), true);
  assert.equal(probeRequested('run=1&source=dev'), true);
  for (const search of ['', '?run=0', '?run=true', '?run=01', '?other=1', null]) {
    assert.equal(probeRequested(search), false, `flag must not be enabled by ${String(search)}`);
  }
});

test('WebGPU probe adapter and limit reports are bounded and JSON-safe', () => {
  assert.deepEqual(cleanAdapterInfo({
    vendor: 'Example', architecture: 42, device: 'Adapter', description: 'x'.repeat(150),
  }), {
    vendor: 'Example', architecture: '', device: 'Adapter', description: 'x'.repeat(120),
  });
  assert.deepEqual(cleanAdapterInfo(null), { vendor: '', architecture: '', device: '', description: '' });
  const limits = cleanLimits({
    maxTextureDimension2D: 8192,
    maxBufferSize: 1024n,
    maxBindGroups: 4,
    maxStorageBuffersPerShaderStage: -1,
    maxVertexBuffers: 'not-a-number',
  });
  assert.equal(limits.maxTextureDimension2D, 8192);
  assert.equal(limits.maxBufferSize, '1024', 'bigint limits are serialized as strings');
  assert.equal(limits.maxBindGroups, 4);
  assert.ok(!('maxStorageBuffersPerShaderStage' in limits), 'negative limits are omitted');
  assert.ok(!('maxVertexBuffers' in limits), 'invalid limits are omitted');
  assert.doesNotThrow(() => JSON.stringify(limits));
});

test('WebGPU triangle shader uses distinct vertex and fragment entry points', () => {
  const source = readFileSync(new URL('../tools/webgpu-probe.js', import.meta.url), 'utf8');
  assert.match(source, /@vertex fn vs_main/);
  assert.match(source, /@fragment fn fs_main/);
  assert.match(source, /entryPoint: 'vs_main'/);
  assert.match(source, /entryPoint: 'fs_main'/);
  assert.match(source, /pass\.draw\(3\)/);
});
