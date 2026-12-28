// DRIVE AMERICA — audio/core.js
// Audio core and mixing (SPEC §6.4.1.1, issue #317).
// Web Audio synthesis core with master/music/sfx mixing, mute and volume
// controls, and graceful degradation. DOM-free logic; the AudioContext is
// injected (or discovered on globalThis) so the core degrades gracefully when
// Web Audio is unavailable (e.g. in a headless/test environment).
//
// Non-goal: no sound content yet — the core only.
//
// Mix topology: musicGain + sfxGain -> masterGain -> destination.
// Audio starts after a user gesture: start() creates the (suspended) context
// and gain nodes; resume() resumes the context when the user interacts.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.audio = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PERSIST_KEY = 'da.audio';

  const DEFAULTS = {
    master: 0.7,
    music: 0.6,
    sfx: 0.8,
    muted: false,
  };

  function clamp(v) {
    v = Number(v);
    if (!Number.isFinite(v)) return 1;
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  // Create the audio core. options = { storage, AudioContextCtor }.
  // AudioContextCtor lets tests inject a mock; otherwise the core looks for
  // globalThis.AudioContext and degrades to a no-op if it is missing.
  function createAudioCore(options) {
    options = options || {};
    const storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    const Ctor = options.AudioContextCtor ||
      (typeof globalThis !== 'undefined' && globalThis.AudioContext ? globalThis.AudioContext : null);

    let ctx = null;
    let masterGain = null, musicGain = null, sfxGain = null;
    let started = false;
    const levels = Object.assign({}, DEFAULTS);
    let muted = DEFAULTS.muted;

    function available() { return !!Ctor; }

    function applyLevels() {
      if (!ctx) return;
      if (masterGain) masterGain.gain.value = muted ? 0 : levels.master;
      if (musicGain) musicGain.gain.value = levels.music;
      if (sfxGain) sfxGain.gain.value = levels.sfx;
    }

    // Create the audio context and gain nodes. Returns true if audio is
    // available and initialized, false if Web Audio is missing (graceful).
    function start() {
      if (!Ctor) return false;
      if (started) return true;
      try {
        ctx = new Ctor();
        masterGain = ctx.createGain();
        musicGain = ctx.createGain();
        sfxGain = ctx.createGain();
        masterGain.connect(ctx.destination);
        musicGain.connect(masterGain);
        sfxGain.connect(masterGain);
        applyLevels();
        started = true;
        return true;
      } catch (e) {
        ctx = null;
        masterGain = musicGain = sfxGain = null;
        started = false;
        return false;
      }
    }

    // Resume the audio context (call after a user gesture). Returns a promise
    // resolving to true if the context is now running, false otherwise.
    function resume() {
      if (!ctx || typeof ctx.resume !== 'function') return Promise.resolve(false);
      try {
        return Promise.resolve(ctx.resume()).then(() => true).catch(() => false);
      } catch (e) {
        return Promise.resolve(false);
      }
    }

    function setMasterVolume(v) { levels.master = clamp(v); applyLevels(); return getMix(); }
    function setMusicVolume(v) { levels.music = clamp(v); applyLevels(); return getMix(); }
    function setSfxVolume(v) { levels.sfx = clamp(v); applyLevels(); return getMix(); }
    function setMuted(m) { muted = !!m; applyLevels(); return getMix(); }

    function getMix() {
      return { master: levels.master, music: levels.music, sfx: levels.sfx, muted: muted };
    }

    function save() {
      if (!storage) return false;
      try {
        storage.setItem(PERSIST_KEY, JSON.stringify({ master: levels.master, music: levels.music, sfx: levels.sfx, muted: muted }));
        return true;
      } catch (e) { return false; }
    }

    function load() {
      if (!storage) return false;
      try {
        const raw = storage.getItem(PERSIST_KEY);
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (data && typeof data === 'object') {
          if (typeof data.master === 'number') levels.master = clamp(data.master);
          if (typeof data.music === 'number') levels.music = clamp(data.music);
          if (typeof data.sfx === 'number') levels.sfx = clamp(data.sfx);
          if (typeof data.muted === 'boolean') muted = data.muted;
        }
        applyLevels();
        return true;
      } catch (e) { return false; }
    }

    function reset() {
      levels.master = DEFAULTS.master;
      levels.music = DEFAULTS.music;
      levels.sfx = DEFAULTS.sfx;
      muted = DEFAULTS.muted;
      applyLevels();
    }

    return {
      available: available,
      start: start,
      resume: resume,
      setMasterVolume: setMasterVolume,
      setMusicVolume: setMusicVolume,
      setSfxVolume: setSfxVolume,
      setMuted: setMuted,
      getMix: getMix,
      save: save,
      load: load,
      reset: reset,
      get started() { return started; },
      get context() { return ctx; },
    };
  }

  return {
    PERSIST_KEY: PERSIST_KEY,
    DEFAULTS: DEFAULTS,
    createAudioCore: createAudioCore,
  };
});
