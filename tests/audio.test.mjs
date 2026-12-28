// DRIVE AMERICA — tests/audio.test.mjs
// Audio core and mixing (SPEC §6.4.1.1, issue #317).
import { DA } from './_setup.mjs';

function mockStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

// A minimal mock AudioContext that records created gain nodes.
function mockAudioContext() {
  const gains = [];
  return {
    state: 'suspended',
    resume() { this.state = 'running'; return Promise.resolve(); },
    destination: { _dest: true },
    createGain() { const g = { gain: { value: 1 }, connect() {} }; gains.push(g); return g; },
    _gains: gains,
  };
}

export const tests = [
  ['Audio: start creates the context and gain nodes', () => {
    const core = DA.audio.createAudioCore({ storage: mockStorage(), AudioContextCtor: mockAudioContext });
    if (!core.available()) throw new Error('audio should be available with a mock context');
    if (core.start() !== true) throw new Error('start should succeed');
    if (core.started !== true) throw new Error('should be started');
    const ctx = core.context;
    if (!ctx) throw new Error('context not created');
    // master, music, sfx gain nodes created in order
    if (ctx._gains.length !== 3) throw new Error('expected 3 gain nodes, got ' + ctx._gains.length);
  }],
  ['Audio: audio starts after a user gesture (resume)', () => {
    const core = DA.audio.createAudioCore({ storage: mockStorage(), AudioContextCtor: mockAudioContext });
    core.start();
    const ctx = core.context;
    if (ctx.state !== 'suspended') throw new Error('context should start suspended');
    return core.resume().then((ok) => {
      if (!ok) throw new Error('resume should succeed');
      if (ctx.state !== 'running') throw new Error('context should be running after resume');
    });
  }],
  ['Audio: mix levels apply to the gain nodes', () => {
    const core = DA.audio.createAudioCore({ storage: mockStorage(), AudioContextCtor: mockAudioContext });
    core.start();
    const ctx = core.context;
    core.setMasterVolume(0.5);
    core.setMusicVolume(0.3);
    core.setSfxVolume(0.9);
    if (Math.abs(ctx._gains[0].gain.value - 0.5) > 1e-9) throw new Error('master gain not applied: ' + ctx._gains[0].gain.value);
    if (Math.abs(ctx._gains[1].gain.value - 0.3) > 1e-9) throw new Error('music gain not applied');
    if (Math.abs(ctx._gains[2].gain.value - 0.9) > 1e-9) throw new Error('sfx gain not applied');
  }],
  ['Audio: mute zeroes the master gain', () => {
    const core = DA.audio.createAudioCore({ storage: mockStorage(), AudioContextCtor: mockAudioContext });
    core.start();
    const ctx = core.context;
    core.setMuted(true);
    if (ctx._gains[0].gain.value !== 0) throw new Error('mute should zero master gain: ' + ctx._gains[0].gain.value);
    core.setMuted(false);
    if (ctx._gains[0].gain.value !== core.getMix().master) throw new Error('unmute should restore master gain');
  }],
  ['Audio: volumes are clamped to [0,1]', () => {
    const core = DA.audio.createAudioCore({ storage: mockStorage(), AudioContextCtor: mockAudioContext });
    core.start();
    core.setMasterVolume(2);
    if (core.getMix().master !== 1) throw new Error('volume should clamp to 1');
    core.setMasterVolume(-1);
    if (core.getMix().master !== 0) throw new Error('volume should clamp to 0');
  }],
  ['Audio: mix levels persist and restore', () => {
    const storage = mockStorage();
    const core = DA.audio.createAudioCore({ storage: storage, AudioContextCtor: mockAudioContext });
    core.start();
    core.setMasterVolume(0.4);
    core.setMusicVolume(0.2);
    core.setSfxVolume(0.9);
    core.setMuted(true);
    if (!core.save()) throw new Error('save failed');
    const core2 = DA.audio.createAudioCore({ storage: storage, AudioContextCtor: mockAudioContext });
    if (!core2.load()) throw new Error('load failed');
    const mix = core2.getMix();
    if (Math.abs(mix.master - 0.4) > 1e-9) throw new Error('master not restored');
    if (Math.abs(mix.music - 0.2) > 1e-9) throw new Error('music not restored');
    if (Math.abs(mix.sfx - 0.9) > 1e-9) throw new Error('sfx not restored');
    if (mix.muted !== true) throw new Error('muted not restored');
  }],
  ['Audio: missing Web Audio degrades gracefully', () => {
    const core = DA.audio.createAudioCore({ storage: mockStorage() }); // no AudioContextCtor, no global AudioContext
    if (core.available() !== false) throw new Error('should report unavailable without a context');
    if (core.start() !== false) throw new Error('start should fail gracefully');
    // setters still store values without crashing
    core.setMasterVolume(0.5);
    core.setMuted(true);
    const mix = core.getMix();
    if (Math.abs(mix.master - 0.5) > 1e-9) throw new Error('levels should still be stored when unavailable');
    // save/load still work
    if (!core.save()) throw new Error('save should work when unavailable');
    const core2 = DA.audio.createAudioCore({ storage: mockStorage() });
    // load from a fresh storage returns false (no data) but does not crash
    if (core2.load() !== false) throw new Error('load with no data should return false');
  }],
  ['Audio: start is idempotent', () => {
    const core = DA.audio.createAudioCore({ storage: mockStorage(), AudioContextCtor: mockAudioContext });
    if (core.start() !== true) throw new Error('first start failed');
    if (core.start() !== true) throw new Error('second start should still succeed');
    if (core.context._gains.length !== 3) throw new Error('second start should not recreate gain nodes');
  }],
  ['Audio: reset restores default mix', () => {
    const core = DA.audio.createAudioCore({ storage: mockStorage(), AudioContextCtor: mockAudioContext });
    core.start();
    core.setMasterVolume(0.1);
    core.setMuted(true);
    core.reset();
    const mix = core.getMix();
    if (Math.abs(mix.master - DA.audio.DEFAULTS.master) > 1e-9) throw new Error('reset did not restore master');
    if (mix.muted !== false) throw new Error('reset did not restore mute');
  }],
];
