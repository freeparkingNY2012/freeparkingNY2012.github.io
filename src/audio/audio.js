/*
 * Drive America — procedural audio (Task 8.x).
 * WebAudio synthesis only. No audio files (SYS-12, ADR-0010).
 * Engine: two detuned saws + sub square, lowpass swept by RPM/load.
 * Wind: filtered noise scaled by speed. Skid: bandpassed noise on slip.
 * Impact: decaying noise burst + low sine thump.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  function AudioEngine() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.6;
    this.muted = false;
    this.started = false;
    this._nodes = null;
  }

  AudioEngine.prototype.start = function () {
    if (this.started) return;
    var AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) { return; }
    var ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(ctx.destination);

    // Engine chain
    var engOsc1 = ctx.createOscillator(); engOsc1.type = 'sawtooth';
    var engOsc2 = ctx.createOscillator(); engOsc2.type = 'sawtooth';
    var engSub = ctx.createOscillator(); engSub.type = 'square';
    var engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 900; engFilter.Q.value = 6;
    var engGain = ctx.createGain(); engGain.gain.value = 0.0;
    var subGain = ctx.createGain(); subGain.gain.value = 0.5;
    engOsc1.connect(engFilter); engOsc2.connect(engFilter); engSub.connect(subGain); subGain.connect(engFilter);
    engFilter.connect(engGain); engGain.connect(this.master);
    engOsc1.frequency.value = 55; engOsc2.frequency.value = 55.7; engSub.frequency.value = 27.5;
    engOsc1.start(); engOsc2.start(); engSub.start();

    // Wind chain
    var windSrc = ctx.createBufferSource();
    windSrc.buffer = this._noiseBuffer(ctx); windSrc.loop = true;
    var windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 480; windFilter.Q.value = 0.8;
    var windGain = ctx.createGain(); windGain.gain.value = 0.0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(this.master);
    windSrc.start();

    // Skid chain
    var skidSrc = ctx.createBufferSource();
    skidSrc.buffer = this._noiseBuffer(ctx); skidSrc.loop = true;
    var skidFilter = ctx.createBiquadFilter(); skidFilter.type = 'bandpass'; skidFilter.frequency.value = 850; skidFilter.Q.value = 2.2;
    var skidGain = ctx.createGain(); skidGain.gain.value = 0.0;
    skidSrc.connect(skidFilter); skidFilter.connect(skidGain); skidGain.connect(this.master);
    skidSrc.start();

    this._nodes = {
      engOsc1: engOsc1, engOsc2: engOsc2, engSub: engSub,
      engFilter: engFilter, engGain: engGain,
      windGain: windGain, windFilter: windFilter,
      skidGain: skidGain
    };
    this.started = true;
  };

  AudioEngine.prototype._noiseBuffer = function (ctx) {
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) { // pink-ish
      var white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      data[i] = last * 6.5;
    }
    return buf;
  };

  // Update per frame from vehicle state + input.
  AudioEngine.prototype.update = function (veh, throttle, slipAmount) {
    if (!this.started || !this.ctx) return;
    var n = this._nodes, ctx = this.ctx;
    var t = ctx.currentTime;
    var rpmN = Math.max(0, Math.min(1, (veh.rpm - veh.spec.idle) / (veh.spec.redline - veh.spec.idle)));
    var load = throttle == null ? 0 : throttle;
    // Base freq ~ RPM: 55..160 Hz fundamental
    var f = 46 + rpmN * 118 + load * 14;
    n.engOsc1.frequency.setTargetAtTime(f, t, 0.03);
    n.engOsc2.frequency.setTargetAtTime(f * 1.011 + 0.7, t, 0.03);
    n.engSub.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    var cutoff = 320 + rpmN * 2600 + load * 700;
    n.engFilter.frequency.setTargetAtTime(cutoff, t, 0.05);
    var eg = 0.05 + rpmN * 0.16 + load * 0.10;
    n.engGain.gain.setTargetAtTime(eg, t, 0.06);
    // Wind from speed
    var spN = Math.min(1, veh.speed / 55);
    n.windGain.gain.setTargetAtTime(spN * spN * 0.34, t, 0.12);
    n.windFilter.frequency.setTargetAtTime(320 + spN * 700, t, 0.15);
    // Skid
    var skid = Math.max(0, Math.min(1, (slipAmount || 0) * 2.4 - 0.35));
    if (veh.speed < 6) skid = 0;
    n.skidGain.gain.setTargetAtTime(skid * 0.30, t, 0.05);
  };

  AudioEngine.prototype.impact = function (strength) {
    if (!this.started || !this.ctx) return;
    var ctx = this.ctx, t = ctx.currentTime;
    var s = Math.max(0.15, Math.min(1, strength || 0.5));
    var o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(72, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.5 * s, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.3);
    // noise burst
    var src = ctx.createBufferSource(); src.buffer = this._noiseBuffer(ctx);
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300; bp.Q.value = 0.7;
    var ng = ctx.createGain();
    ng.gain.setValueAtTime(0.42 * s, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    src.connect(bp); bp.connect(ng); ng.connect(this.master);
    src.start(t); src.stop(t + 0.22);
  };

  AudioEngine.prototype.setVolume = function (v) {
    this.volume = v;
    if (this.master && !this.muted) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  };
  AudioEngine.prototype.setMuted = function (m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
  };

  DA.AudioEngine = AudioEngine;
})();
