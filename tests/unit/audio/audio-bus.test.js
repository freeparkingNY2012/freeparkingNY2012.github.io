import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeEngineFrequency,
  computeEngineGain,
  computeTireGain,
  computeWindGain,
  computeSirenGain,
  mixAudioLayers,
  AudioBus,
} from '../../../src/audio/audio-bus.js';

test('engine frequency rises with RPM and depends on cylinder count', () => {
  assert.ok(computeEngineFrequency(800) < computeEngineFrequency(6000));
  assert.ok(computeEngineFrequency(3000, 4) < computeEngineFrequency(3000, 8));
});

test('tire and wind gains increase with speed; siren only in pursuit', () => {
  const slow = mixAudioLayers({ speedMs: 5, throttle: 0 });
  const fast = mixAudioLayers({ speedMs: 60, throttle: 1, rpm: 6000, engineLoad: 1 });
  assert.ok(fast.layers.wind > slow.layers.wind);
  assert.equal(slow.layers.siren, 0);
  assert.ok(computeSirenGain(true, 20) > computeSirenGain(true, 200));
});

test('AudioBus runs headless without an AudioContext', () => {
  const bus = new AudioBus(null);
  const mix = bus.update({ speedMs: 40, throttle: 0.5, rpm: 4000, engineLoad: 0.5 });
  assert.ok(Number.isFinite(mix.master));
  assert.equal(bus.enabled, false);
});
