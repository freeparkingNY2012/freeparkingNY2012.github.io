// Drive America — audio core and mixing (task 6.4.1.1).
// Web Audio context management with master/music/sfx mixing, mute
// and volume controls, and graceful degradation when Web Audio is
// unavailable. No sound content yet — the core only. The AudioContext
// is injected so the module stays testable outside the browser.
DA.audio_core = (function () {
  "use strict";

  const BUSES = ["master", "music", "sfx"];

  const DEFAULTS = {
    masterVolume: 1.0,
    musicVolume: 0.7,
    sfxVolume: 0.9,
    masterMuted: false,
  };

  // Validate a volume level (0..1).
  function validateVolume(value) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
      return { ok: false, reason: "not-a-volume" };
    }
    return { ok: true, reason: null };
  }

  // Create the audio core.
  // opts: { audioContextFactory, saveSystem, params }
  // audioContextFactory: () => AudioContext-like, e.g. window.AudioContext.
  // Injected so the module degrades gracefully (and is testable) when
  // Web Audio is missing.
  function createAudioCore(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const saveSystem = (opts && opts.saveSystem) || null;
    const factory = (opts && opts.audioContextFactory) || null;

    const state = {
      supported: false,     // Web Audio available?
      created: false,       // AudioContext created?
      context: null,        // the AudioContext instance
      running: false,       // context resumed after a user gesture?
      buses: {
        master: { volume: p.masterVolume, muted: p.masterMuted, node: null },
        music: { volume: p.musicVolume, muted: false, node: null },
        sfx: { volume: p.sfxVolume, muted: false, node: null },
      },
    };

    // Attempt to create the AudioContext. Any failure (missing
    // factory, factory throws) degrades to unsupported.
    function init() {
      if (state.created || !factory) return false;
      try {
        const context = factory();
        if (!context || typeof context.createGain !== "function" || typeof context.resume !== "function") {
          return false;
        }
        state.supported = true;
        state.created = true;
        state.context = context;
        // Build the gain chain: music/sfx -> master -> destination.
        const masterGain = context.createGain();
        masterGain.gain.value = effectiveVolume("master");
        try { masterGain.connect(context.destination); } catch (e) { /* noop */ }
        for (const bus of ["music", "sfx"]) {
          const gain = context.createGain();
          gain.gain.value = effectiveVolume(bus);
          try { gain.connect(masterGain); } catch (e) { /* noop */ }
          state.buses[bus].node = gain;
        }
        state.buses.master.node = masterGain;
      } catch (e) {
        state.supported = false;
        state.created = false;
      }
      return state.created;
    }

    // The effective gain for a bus: 0 when muted, else the volume.
    function effectiveVolume(bus) {
      const b = state.buses[bus];
      if (!b) return 0;
      return b.muted ? 0 : b.volume;
    }

    // Apply the effective gain of a bus to its gain node.
    function applyGain(bus) {
      const b = state.buses[bus];
      if (!b || !b.node) return;
      b.node.gain.value = effectiveVolume(bus);
    }

    // Resume the context. Called from a user gesture (click, keydown).
    // Returns true once the context is running.
    function resume() {
      if (!state.supported || !state.created) return false;
      try {
        const result = state.context && state.context.resume ? state.context.resume() : null;
        if (result && typeof result.then === "function") {
          result.then(() => { state.running = true; }, () => { state.running = false; });
        } else {
          state.running = true;
        }
      } catch (e) {
        state.running = false;
        return false;
      }
      return state.running;
    }

    // Lazily create the context; returns whether it is available.
    function ensure() {
      if (state.created) return true;
      return init();
    }

    // Set a bus volume (0..1). Applies immediately when the context
    // exists; otherwise it is stored for when the context is created.
    function setVolume(bus, value) {
      if (!BUSES.includes(bus)) return { ok: false, reason: "unknown-bus" };
      const check = validateVolume(value);
      if (!check.ok) return check;
      state.buses[bus].volume = value;
      applyGain(bus);
      return { ok: true, reason: null };
    }

    // Mute/unmute a bus.
    function setMuted(bus, muted) {
      if (!BUSES.includes(bus)) return { ok: false, reason: "unknown-bus" };
      if (typeof muted !== "boolean") return { ok: false, reason: "not-a-boolean" };
      state.buses[bus].muted = muted;
      applyGain(bus);
      return { ok: true, reason: null };
    }

    // Master mute (mutes everything).
    function setMasterMuted(muted) {
      return setMuted("master", muted);
    }

    function getVolume(bus) {
      return state.buses[bus] ? state.buses[bus].volume : null;
    }

    function isMuted(bus) {
      return state.buses[bus] ? state.buses[bus].muted : null;
    }

    // Persist the mix levels.
    function persist() {
      if (!saveSystem || typeof saveSystem.load !== "function" || typeof saveSystem.save !== "function") return false;
      const data = saveSystem.load() || {};
      data.audio = {
        masterVolume: state.buses.master.volume,
        musicVolume: state.buses.music.volume,
        sfxVolume: state.buses.sfx.volume,
        masterMuted: state.buses.master.muted,
      };
      saveSystem.save(data);
      return true;
    }

    // Restore persisted mix levels.
    function restore() {
      if (!saveSystem || typeof saveSystem.load !== "function") return false;
      const data = saveSystem.load();
      if (!data || !data.audio || typeof data.audio !== "object") return false;
      const audio = data.audio;
      for (const bus of BUSES) {
        const volumeKey = bus + "Volume";
        if (audio[volumeKey] !== undefined) {
          const check = validateVolume(audio[volumeKey]);
          if (check.ok) state.buses[bus].volume = audio[volumeKey];
        }
      }
      if (typeof audio.masterMuted === "boolean") {
        state.buses.master.muted = audio.masterMuted;
      }
      for (const bus of BUSES) applyGain(bus);
      return true;
    }

    // Tear down the context (keeps configured mix levels).
    function destroy() {
      for (const bus of BUSES) {
        state.buses[bus].node = null;
      }
      state.created = false;
      state.running = false;
      state.supported = false;
    }

    return {
      state,
      BUSES,
      supported: () => state.supported,
      created: () => state.created,
      running: () => state.running,
      init,
      ensure,
      resume,
      setVolume,
      setMuted,
      setMasterMuted,
      getVolume,
      isMuted,
      persist,
      restore,
      destroy,
    };
  }

  return {
    BUSES,
    DEFAULTS,
    validateVolume,
    createAudioCore,
  };
})();
