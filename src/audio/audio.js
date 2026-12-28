/*
 * audio/audio.js — procedural WebAudio sound: engine (saw + sub osc through
 * lowpass, pitch from RPM), wind noise (speed-scaled), tire skid noise,
 * horn. No audio assets. Must be started from a user gesture.
 */
(function (global) {
  'use strict';
  const DA = (global.DA = global.DA || {});
  const { clamp } = DA.math;

  function createAudio() {
    let ctx = null, master = null;
    let engOsc = null, engSub = null, engFilter = null, engGain = null;
    let windSrc = null, windGain = null, skidSrc = null, skidGain = null;
    let hornOsc = null, hornGain = null;
    let muted = false;
    let started = false;

    function makeNoiseBuffer(c) {
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    }

    function start() {
      if (started) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      // gentle limiter via dynamics compressor
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 8;
      master.connect(comp); comp.connect(ctx.destination);

      // engine
      engOsc = ctx.createOscillator(); engOsc.type = 'sawtooth';
      engSub = ctx.createOscillator(); engSub.type = 'square';
      engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass';
      engFilter.frequency.value = 600; engFilter.Q.value = 2.5;
      engGain = ctx.createGain(); engGain.gain.value = 0.0;
      const subGain = ctx.createGain(); subGain.gain.value = 0.6;
      engOsc.connect(engFilter);
      engSub.connect(subGain); subGain.connect(engFilter);
      engFilter.connect(engGain); engGain.connect(master);
      engOsc.start(); engSub.start();

      const noiseBuf = makeNoiseBuffer(ctx);
      // wind
      windSrc = ctx.createBufferSource(); windSrc.buffer = noiseBuf; windSrc.loop = true;
      const windFilt = ctx.createBiquadFilter(); windFilt.type = 'bandpass'; windFilt.frequency.value = 700; windFilt.Q.value = 0.4;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      windSrc.connect(windFilt); windFilt.connect(windGain); windGain.connect(master);
      windSrc.start();
      // skid
      skidSrc = ctx.createBufferSource(); skidSrc.buffer = noiseBuf; skidSrc.loop = true; skidSrc.playbackRate.value = 0.7;
      const skidFilt = ctx.createBiquadFilter(); skidFilt.type = 'bandpass'; skidFilt.frequency.value = 1200; skidFilt.Q.value = 2.2;
      skidGain = ctx.createGain(); skidGain.gain.value = 0;
      skidSrc.connect(skidFilt); skidFilt.connect(skidGain); skidGain.connect(master);
      skidSrc.start();
      // horn
      hornOsc = ctx.createOscillator(); hornOsc.type = 'square'; hornOsc.frequency.value = 392;
      hornGain = ctx.createGain(); hornGain.gain.value = 0;
      hornOsc.connect(hornGain); hornGain.connect(master);
      hornOsc.start();

      started = true;
    }

    function update(s) {
      if (!started || !ctx) return;
      const t = ctx.currentTime;
      const rpm = s.rpm || 900;
      const f = 28 + rpm * 0.042;
      engOsc.frequency.setTargetAtTime(f, t, 0.03);
      engSub.frequency.setTargetAtTime(f * 0.5, t, 0.03);
      engFilter.frequency.setTargetAtTime(350 + rpm * 0.28 + (s.throttle || 0) * 900, t, 0.05);
      const eg = muted ? 0 : 0.035 + (s.throttle || 0) * 0.13 + clamp(rpm / 8000, 0, 1) * 0.05;
      engGain.gain.setTargetAtTime(eg, t, 0.06);
      const spd = Math.abs(s.u || 0);
      const wg = muted ? 0 : clamp(Math.pow(spd / 55, 2) * 0.22 + (spd > 2 ? 0.01 : 0), 0, 0.28);
      windGain.gain.setTargetAtTime(wg, t, 0.15);
      const slip = Math.abs(s.v || 0);
      const sg = muted ? 0 : (slip > 3.2 && spd > 6 ? clamp((slip - 3) * 0.03, 0, 0.15) : 0);
      skidGain.gain.setTargetAtTime(sg, t, 0.05);
      hornGain.gain.setTargetAtTime(muted ? 0 : (s.horn ? 0.12 : 0), t, 0.02);
    }

    function setMuted(m) { muted = m; }

    return { start, update, setMuted, get started() { return started; } };
  }

  const api = { createAudio };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.audioMod = api;
})(typeof window !== 'undefined' ? window : globalThis);
