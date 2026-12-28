import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameAudio, interiorMixForCamera, surfaceNoiseMix, spatialGainForDistance, spatialMixForSource, rankSpatialSources, externalEngineHz, SPATIAL_AUDIO } from '../src/audio.js';

test('interior mix: hood is muffled vs chase, cinematic is open, unknown falls back to chase', () => {
  const hood = interiorMixForCamera('hood');
  const cockpit = interiorMixForCamera('cockpit');
  const chase = interiorMixForCamera('chase');
  const cine = interiorMixForCamera('cinematic');
  assert.equal(hood.interior, 1);
  assert.equal(cockpit.interior, 1);
  assert.ok(hood.engineCutoffHz < chase.engineCutoffHz, 'hood engine darker than chase');
  assert.ok(hood.noiseCutoffHz < chase.noiseCutoffHz);
  assert.ok(hood.windGainScale < chase.windGainScale);
  assert.ok(hood.skidGainScale < chase.skidGainScale);
  assert.ok(hood.rainGainScale < chase.rainGainScale);
  assert.ok(cine.engineCutoffHz >= chase.engineCutoffHz, 'cinematic at least as open as chase');
  assert.equal(interiorMixForCamera('nonsense').engineCutoffHz, chase.engineCutoffHz);
  assert.equal(interiorMixForCamera(undefined).interior, 0);
});

test('spatial gain: monotonic falloff, bounded, silent beyond max distance', () => {
  const ds = [0, 5, 10, 25, 50, 100, 150, 189, 190, 300];
  const gains = ds.map((d) => spatialGainForDistance(d));
  for (let i = 1; i < gains.length; i++) assert.ok(gains[i] <= gains[i - 1] + 1e-12, `non-increasing at ${ds[i]}m`);
  for (const g of gains) assert.ok(g >= 0 && g <= 1);
  assert.equal(gains[0], 1);
  assert.ok(gains[2] > 0.2 && gains[2] < 0.6, 'reference-distance gain is mid-range');
  assert.equal(spatialGainForDistance(SPATIAL_AUDIO.maxDistanceM), 0);
  assert.equal(spatialGainForDistance(5000), 0);
  assert.equal(spatialGainForDistance(NaN), 0);
});

test('spatial mix: centre pan ahead, correct signs at the sides, behind quieter than ahead', () => {
  const listener = { x: 0, z: 0, heading: 0 }; // facing +Z; right hand is -X
  const ahead = spatialMixForSource({ x: 0, z: 50 }, listener);
  assert.ok(Math.abs(ahead.pan) < 1e-9, 'dead ahead pans centre');
  const right = spatialMixForSource({ x: -50, z: 0 }, listener);
  assert.ok(right.pan > 0.8, `right side pans right (+), got ${right.pan}`);
  const left = spatialMixForSource({ x: 50, z: 0 }, listener);
  assert.ok(left.pan < -0.8, `left side pans left (-), got ${left.pan}`);
  const behind = spatialMixForSource({ x: 0, z: -50 }, listener);
  assert.ok(Math.abs(behind.pan) < 1e-9);
  assert.ok(behind.gain < ahead.gain, 'behind is quieter than ahead at same distance');
  // Rotated listener: facing +X (east), right hand is +Z (south in xz).
  const east = { x: 0, z: 0, heading: Math.PI / 2 };
  assert.ok(spatialMixForSource({ x: 0, z: 50 }, east).pan > 0.8);
  assert.ok(Math.abs(spatialMixForSource({ x: 50, z: 0 }, east).pan) < 1e-9);
});

test('rankSpatialSources: loudest first, limit honoured, invalid sources dropped', () => {
  const listener = { x: 0, z: 0, heading: 0 };
  const ranked = rankSpatialSources([
    { id: 'far', x: 0, z: 170, level: 0.2 },
    { id: 'near-quiet', x: 0, z: 15, level: 0.05 },
    { id: 'near', x: -12, z: 12, level: 0.25 },
    { id: 'invalid', x: NaN, z: 5 },
    null,
  ], listener, 2);
  assert.equal(ranked.length, 2);
  assert.ok(ranked[0].effectiveGain >= ranked[1].effectiveGain);
  for (const r of ranked) assert.ok(r.effectiveGain >= 0 && r.effectiveGain <= 1);
  assert.equal(rankSpatialSources([], listener).length, 0);
  assert.equal(rankSpatialSources(null, listener).length, 0);
});

test('surface noise: wind grows with speed, skid needs speed+slip, hood muffles all channels', () => {
  const idle = surfaceNoiseMix({ speed: 0, slip: 1, camera: 'chase' });
  assert.equal(idle.skidGain, 0);
  const cruise = surfaceNoiseMix({ speed: 25, slip: 0, camera: 'chase' });
  const fast = surfaceNoiseMix({ speed: 45, slip: 0, camera: 'chase' });
  assert.ok(fast.windGain > cruise.windGain && cruise.windGain > 0);
  const sliding = surfaceNoiseMix({ speed: 20, slip: 0.8, camera: 'chase' });
  assert.ok(sliding.skidGain > 0.08);
  const hood = surfaceNoiseMix({ speed: 45, slip: 0.8, raining: true, camera: 'hood' });
  const chase = surfaceNoiseMix({ speed: 45, slip: 0.8, raining: true, camera: 'chase' });
  assert.ok(hood.windGain < chase.windGain);
  assert.ok(hood.skidGain < chase.skidGain);
  assert.ok(hood.rainGain < chase.rainGain);
  for (const m of [idle, cruise, fast, sliding, hood, chase]) {
    assert.ok(m.windGain >= 0 && m.windGain <= 0.3);
    assert.ok(m.skidGain >= 0 && m.skidGain <= 0.3);
  }
});

test('externalEngineHz is bounded and rises with source speed', () => {
  assert.ok(externalEngineHz({ baseHz: 55, speed: 0 }) < externalEngineHz({ baseHz: 55, speed: 20 }));
  assert.equal(externalEngineHz({ baseHz: 9999, speed: 999 }), 260);
  assert.equal(externalEngineHz({ baseHz: 1, speed: 0 }), 35);
  assert.equal(externalEngineHz({}), 55);
});

test('GameAudio without an AudioContext is a safe no-op', () => {
  const a = new GameAudio();
  assert.doesNotThrow(() => a.update({ rpm: 3000, load: 0.5, speed: 20, slip: 0.5, camera: 'hood', externalSources: [{ id: 'x', x: 5, z: 5 }] }));
  assert.doesNotThrow(() => a.silenceExternalSources());
  assert.doesNotThrow(() => a.thud(0.5));
});

// Minimal fake WebAudio graph: records parameter automation so the test can
// prove the hood/chase filter difference and positional panning reach nodes.
class FakeParam {
  constructor(v = 0) { this.value = v; }
  setTargetAtTime(v) { this.value = v; }
  setValueAtTime(v) { this.value = v; }
  exponentialRampToValueAtTime() {}
}
class FakeNode {
  constructor() { this.frequency = new FakeParam(); this.Q = new FakeParam(); this.gain = new FakeParam(); this.pan = new FakeParam(); }
  connect() {}
  start() {}
  stop() {}
}
class FakeAudioContext {
  constructor() { this.sampleRate = 48000; this.currentTime = 0; this.destination = new FakeNode(); }
  createGain() { return new FakeNode(); }
  createOscillator() { return new FakeNode(); }
  createBiquadFilter() { return new FakeNode(); }
  createStereoPanner() { return new FakeNode(); }
  createBufferSource() { return new FakeNode(); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
}

test('GameAudio drives engine lowpass by camera and pans external voices (fake context)', () => {
  const prevWindow = globalThis.window;
  globalThis.window = { AudioContext: FakeAudioContext };
  try {
    const a = new GameAudio();
    a.start(0.7, false);
    assert.ok(a.started);
    assert.ok(a.engineFilter, 'persistent engine filter exists');
    a.update({ rpm: 3000, load: 0.4, speed: 20, baseHz: 55, camera: 'chase' });
    const chaseCutoff = a.engineFilter.frequency.value;
    a.update({ rpm: 3000, load: 0.4, speed: 20, baseHz: 55, camera: 'hood' });
    const hoodCutoff = a.engineFilter.frequency.value;
    assert.ok(hoodCutoff < chaseCutoff, `hood cutoff ${hoodCutoff} < chase cutoff ${chaseCutoff}`);
    assert.ok(a.windGain && a.skidGain && a.rainGain, 'separate wind/skid/rain gains exist');
    // Source on the driver's right (-X when facing +Z) must pan right.
    const listener = { x: 0, z: 0, heading: 0 };
    a.updateExternalSources([{ id: 'traffic-3', x: -30, z: 0, speed: 12, baseHz: 55, level: 0.25 }], listener);
    const voice = a.externalVoices.get('traffic-3');
    assert.ok(voice, 'external voice pooled for ranked source');
    assert.ok(voice.panner && voice.panner.pan.value > 0.5, `panned right, got ${voice.panner && voice.panner.pan.value}`);
    assert.ok(voice.gain.gain.value > 0, 'voice audible at 30 m');
    a.updateExternalSources([], listener);
    assert.equal(voice.gain.gain.value, 0, 'empty source set silences pooled voices');
  } finally {
    if (prevWindow === undefined) delete globalThis.window; else globalThis.window = prevWindow;
  }
});
