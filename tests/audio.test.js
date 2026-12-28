import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GameAudio,
  ACOUSTIC_PROFILES,
  acousticProfile,
  blendAcousticProfile,
} from '../src/audio.js';

class FakeParam {
  constructor(value = 0) { this._value = value; this.targets = []; this.directWrites = 0; }
  get value() { return this._value; }
  set value(value) { this._value = value; this.directWrites += 1; }
  setTargetAtTime(value) { this._value = value; this.targets.push(value); }
}

function paramNode(value = 0) {
  return {
    frequency: new FakeParam(value),
    gain: new FakeParam(value),
    connect() {},
    start() {},
    stop() {},
  };
}

function audioWithMockNodes() {
  const audio = new GameAudio();
  audio.ctx = { currentTime: 1 };
  audio.started = true;
  audio.engineOsc = paramNode();
  audio.engineOsc2 = paramNode();
  audio.engineFilter = paramNode(ACOUSTIC_PROFILES.exterior.engineCutoff);
  audio.engineGain = paramNode();
  audio.noiseFilter = paramNode(ACOUSTIC_PROFILES.exterior.noiseCutoff);
  audio.noiseGain = paramNode();
  audio.rainFilter = paramNode(ACOUSTIC_PROFILES.exterior.rainCutoff);
  audio.rainGain = paramNode();
  return audio;
}

function update(audio, camera, dt = 1 / 60, interior) {
  audio.update({ rpm: 3200, load: 0.7, speed: 30, baseHz: 55, offroad: 0.2, raining: true, camera, dt, interior });
}

test('camera acoustic profiles are distinct and exterior is the cinematic fallback', () => {
  const chase = acousticProfile('chase');
  const hood = acousticProfile('hood');
  assert.deepEqual(acousticProfile('cinematic'), chase);
  assert.ok(hood.engineGain > chase.engineGain);
  assert.ok(hood.engineCutoff < chase.engineCutoff, 'hood low-pass muffles engine highs');
  assert.ok(hood.windGain < chase.windGain);
  assert.ok(hood.rainGain < chase.rainGain);
  assert.notEqual(hood, ACOUSTIC_PROFILES.interior);
});

test('acoustic blending is clamped and interpolates every filter/gain channel', () => {
  const exterior = acousticProfile('chase');
  const interior = acousticProfile('hood');
  assert.deepEqual(blendAcousticProfile(exterior, interior, -1), exterior);
  assert.deepEqual(blendAcousticProfile(exterior, interior, 2), interior);
  const halfway = blendAcousticProfile(exterior, interior, 0.5);
  assert.equal(halfway.engineGain, (exterior.engineGain + interior.engineGain) / 2);
  assert.equal(halfway.windGain, (exterior.windGain + interior.windGain) / 2);
  assert.equal(halfway.engineCutoff, (exterior.engineCutoff + interior.engineCutoff) / 2);
});

test('GameAudio smoothly applies hood and chase mixes to engine, wind, and rain', () => {
  const audio = audioWithMockNodes();
  update(audio, 'chase');
  const exterior = {
    engine: audio.engineGain.gain.value,
    wind: audio.noiseGain.gain.value,
    rain: audio.rainGain.gain.value,
    engineCutoff: audio.engineFilter.frequency.value,
    windCutoff: audio.noiseFilter.frequency.value,
  };
  for (let i = 0; i < 180; i += 1) update(audio, 'hood');
  assert.ok(audio.engineGain.gain.value > exterior.engine);
  assert.ok(audio.noiseGain.gain.value < exterior.wind);
  assert.ok(audio.rainGain.gain.value < exterior.rain);
  assert.ok(audio.engineFilter.frequency.value < exterior.engineCutoff);
  assert.ok(audio.noiseFilter.frequency.value < exterior.windCutoff);
  const hoodBlend = audio.acousticBlend;
  assert.ok(hoodBlend > 0.95);

  for (let i = 0; i < 180; i += 1) update(audio, 'chase');
  assert.ok(audio.acousticBlend < 0.05);
  assert.ok(audio.noiseGain.gain.value > exterior.wind * 0.8);
  assert.ok(audio.engineGain.gain.value < exterior.engine * 1.1);

  // Camera transitions must use Web Audio's smoothed parameter API, not direct
  // gain writes that can produce a click.
  for (const node of [audio.engineGain, audio.noiseGain, audio.rainGain, audio.engineFilter, audio.noiseFilter, audio.rainFilter]) {
    assert.ok(node.gain?.targets.length || node.frequency?.targets.length);
  }
  assert.equal(audio.engineGain.gain.directWrites, 0);
  assert.equal(audio.noiseGain.gain.directWrites, 0);
  assert.equal(audio.engineFilter.frequency.directWrites, 0);

  // Numeric mix callers remain supported for compatibility with other audio
  // integrations; the value is clamped before it reaches the blend.
  for (let i = 0; i < 180; i += 1) update(audio, 'chase', 1 / 60, 1);
  assert.ok(audio.acousticBlend > 0.95);
  for (let i = 0; i < 180; i += 1) update(audio, 'chase', 1 / 60, 4);
  assert.ok(audio.acousticBlend > 0.95, 'numeric interior input is clamped to one');
  for (let i = 0; i < 180; i += 1) update(audio, 'chase', 1 / 60, -4);
  assert.ok(audio.acousticBlend < 0.05, 'numeric interior input is clamped to zero');
});
