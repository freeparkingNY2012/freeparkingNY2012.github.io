// DRIVE AMERICA — audio/engine.js
// Engine sound synthesis (SPEC §6.4.2.1, issue #318).
// Synthesizes engine sound from RPM and throttle: an oscillator/noise tone
// mapped to RPM (pitch) and load (tone characteristics), with intake and
// exhaust layers. DOM-free logic; the Web Audio nodes are created through the
// audio core's context and degrade gracefully when audio is unavailable.
//
// Non-goal: no transmission whine detail beyond basics.
//
// The parameter mapping (computeEngineParams) is a pure function of
// (rpm, throttle) so it is testable without Web Audio; createEngineSound
// wires those parameters to live oscillators when a context is available.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.engine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    idleRpm: 800,
    maxRpm: 7000,
    idleFreq: 40,       // Hz at idle
    redlineFreq: 320,  // Hz at redline (pitch follows RPM)
    idleFilter: 400,   // Hz lowpass at idle
    maxFilter: 2400,   // Hz lowpass at full load (brighter with load)
    maxGain: 0.5,
    intakeMix: 0.35,
    exhaustMix: 0.65,
    harmonics: 2,
  };

  function clamp(v, lo, hi) {
    v = Number(v);
    if (!Number.isFinite(v)) v = 0;
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Compute the engine sound parameters for a given RPM and throttle.
  // Pure function — testable without Web Audio.
  // Returns { pitch, gain, filterFreq, intakeGain, exhaustGain, harmonics }.
  function computeEngineParams(rpm, throttle, config) {
    const c = Object.assign({}, DEFAULTS, config || {});
    rpm = clamp(rpm, 0, c.maxRpm);
    throttle = clamp(throttle, 0, 1);

    // pitch follows RPM across the idle..redline range: idleFreq at idleRpm,
    // redlineFreq at maxRpm. Below idle the engine is silent, so the pitch is
    // pinned to the idle tone.
    const span = Math.max(0, c.maxRpm - c.idleRpm);
    const t = span > 0 ? clamp((rpm - c.idleRpm) / span, 0, 1) : 0;
    const pitch = c.idleFreq + t * (c.redlineFreq - c.idleFreq);

    // gain: silent at/below idle, scales with RPM above idle and with load
    const rpmGain = rpm <= c.idleRpm ? 0 : (rpm - c.idleRpm) / span;
    const gain = rpmGain * (0.4 + 0.6 * throttle) * c.maxGain;

    // filter frequency brightens with load (tone characteristics)
    const filterFreq = c.idleFilter + throttle * (c.maxFilter - c.idleFilter);

    // intake + exhaust layer gains
    const intakeGain = gain * c.intakeMix;
    const exhaustGain = gain * c.exhaustMix;

    return {
      pitch: pitch,
      gain: gain,
      filterFreq: filterFreq,
      intakeGain: intakeGain,
      exhaustGain: exhaustGain,
      harmonics: c.harmonics,
    };
  }

  // Create a stateful engine sound bound to an audio core. When the core has a
  // running context, update() drives live oscillators; otherwise it degrades
  // to computing parameters only (no crash).
  function createEngineSound(audioCore, config) {
    const c = Object.assign({}, DEFAULTS, config || {});
    let ctx = null;
    let out = null, filter = null, osc = null, osc2 = null;
    let started = false;
    let lastParams = computeEngineParams(0, 0, c);

    function start() {
      if (!audioCore || !audioCore.available() || !audioCore.started) return false;
      ctx = audioCore.context;
      if (!ctx) return false;
      try {
        out = ctx.createGain();
        out.gain.value = 0;
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = c.idleFilter;
        osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = c.idleFreq;
        osc2 = ctx.createOscillator();
        osc2.type = 'square';
        osc2.frequency.value = c.idleFreq * 2; // harmonic
        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(out);
        out.connect(ctx.destination);
        if (typeof osc.start === 'function') osc.start();
        if (typeof osc2.start === 'function') osc2.start();
        started = true;
        return true;
      } catch (e) {
        ctx = null; out = filter = osc = osc2 = null; started = false;
        return false;
      }
    }

    // Apply RPM/throttle to the engine. Returns the computed params.
    function update(rpm, throttle) {
      const p = computeEngineParams(rpm, throttle, c);
      lastParams = p;
      if (!started || !ctx) return p;
      try {
        osc.frequency.value = p.pitch;
        osc2.frequency.value = p.pitch * 2;
        filter.frequency.value = p.filterFreq;
        out.gain.value = p.gain;
      } catch (e) { /* graceful: ignore Web Audio errors */ }
      return p;
    }

    // Stop cleanly: ramp the output gain to zero.
    function stop() {
      if (!started || !ctx || !out) return;
      try { out.gain.value = 0; } catch (e) { /* ignore */ }
      started = false;
    }

    return {
      start: start,
      update: update,
      stop: stop,
      getParams: function () { return lastParams; },
      get started() { return started; },
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    computeEngineParams: computeEngineParams,
    createEngineSound: createEngineSound,
  };
});
