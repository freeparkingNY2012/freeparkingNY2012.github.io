// Drive America — engine sound synthesis (task 6.4.2.1).
// Oscillator/noise engine tone mapped to RPM and throttle load,
// with intake and exhaust layers. Pitch follows RPM; load modulates
// tone characteristics; the sound stops cleanly at idle. The Web
// Audio graph is driven by an injected AudioContext (from the audio
// core, task 6.4.1.1) so the module stays testable without a browser.
DA.audio_engine = (function () {
  "use strict";

  const DEFAULTS = {
    idleRpm: 800,
    maxRpm: 7000,
    baseFrequency: 40,     // exhaust oscillator base (Hz)
    freqRange: 120,        // exhaust oscillator sweep at max RPM (Hz)
    intakeRatio: 2.0,      // intake layer frequency multiplier
    masterGain: 0.3,       // overall engine volume
    idleGain: 0,           // gain at/below idle (silence)
    rampTime: 0.05,        // gain ramp seconds for smooth stops
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Compute the synthesis parameters for one engine state. Pure
  // math — no Web Audio — so it can be cross-checked with telemetry
  // and unit-tested directly.
  // telemetry: { rpm, throttle }
  function computeEngineParams(telemetry, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const rpm = clamp(Number(telemetry && telemetry.rpm) || 0, 0, p.maxRpm);
    const throttle = clamp(Number(telemetry && telemetry.throttle) || 0, 0, 1);
    const idleRpm = p.idleRpm;
    const rpmFrac = clamp((rpm - idleRpm) / (p.maxRpm - idleRpm), 0, 1);
    // Pitch follows RPM: the exhaust oscillator sweeps upward with RPM.
    const frequency = p.baseFrequency + rpmFrac * p.freqRange;
    // Intake layer rides above the exhaust tone.
    const intakeFrequency = frequency * p.intakeRatio;
    // Load modulates tone: higher throttle adds harmonic drive.
    const loadFactor = clamp(throttle, 0, 1);
    const isIdle = rpm <= idleRpm;
    const gain = isIdle ? p.idleGain : p.masterGain * (0.4 + 0.6 * loadFactor);
    return {
      rpm,
      throttle,
      frequency,
      intakeFrequency,
      detune: loadFactor * 5,   // slight detune with load for character
      gain,
      idle: isIdle,
      active: gain > 0,
    };
  }

  // Create the engine sound. opts: { context, params }
  // context: an AudioContext-like (from the audio core). When absent
  // the sound stays silent but parameter computation still works.
  function createEngineSound(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const context = (opts && opts.context) || null;

    const state = {
      running: false,
      lastParams: computeEngineParams({ rpm: p.idleRpm, throttle: 0 }, p),
      graph: null,   // { exhaust, intake, gain }
    };

    function buildGraph() {
      const c = context;
      const exhaust = c.createOscillator();
      exhaust.type = "sawtooth";
      exhaust.frequency.value = state.lastParams.frequency;
      const intake = c.createBufferSource();
      intake.buffer = c.createBuffer ? c.createBuffer(1, 256, 44100) : null;
      const gain = c.createGain();
      gain.gain.value = state.lastParams.gain;
      if (typeof exhaust.connect === "function") exhaust.connect(gain);
      if (typeof intake.connect === "function") intake.connect(gain);
      if (typeof gain.connect === "function") gain.connect(c.destination);
      if (typeof exhaust.start === "function") exhaust.start();
      if (typeof intake.start === "function") intake.start();
      state.graph = { exhaust, intake, gain };
    }

    // Start the sound (after the audio core resumed on a gesture).
    function start() {
      if (!context || state.running) return false;
      if (!state.graph) buildGraph();
      state.running = true;
      return true;
    }

    // Update the sound from telemetry: { rpm, throttle }.
    function update(telemetry) {
      const sp = computeEngineParams(telemetry, p);
      state.lastParams = sp;
      if (!state.running || !state.graph) return sp;
      const graph = state.graph;
      if (graph.exhaust.frequency) graph.exhaust.frequency.value = sp.frequency;
      if (graph.intake.frequency) graph.intake.frequency.value = sp.intakeFrequency;
      if (graph.gain.gain) graph.gain.gain.value = sp.gain;
      return sp;
    }

    // Stop the sound cleanly (gain to idle/silence).
    function stop() {
      if (!state.running) return false;
      state.running = false;
      if (state.graph && state.graph.gain && state.graph.gain.gain) {
        state.graph.gain.gain.value = p.idleGain;
      }
      return true;
    }

    // Current synthesis parameters (for telemetry cross-checks).
    function params() {
      return state.lastParams;
    }

    return {
      state,
      start,
      update,
      stop,
      params,
      compute: (telemetry) => computeEngineParams(telemetry, p),
    };
  }

  return {
    DEFAULTS,
    computeEngineParams,
    createEngineSound,
  };
})();
