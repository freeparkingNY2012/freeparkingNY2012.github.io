// Procedural WebAudio (Phase 2.7 v1, Phase 10 partial): synthesized engine, tire, wind,
// siren. No audio files shipped. All guarded — audio failure must never break the game.

import { clamp } from './rng.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.volume = 0.7;
  }

  init() {
    if (this.ready) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = this.ctx = new AC();
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume * 0.9;
      this.master.connect(ctx.destination);

      // engine: two oscillators through a resonant lowpass
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 600;
      this.engineFilter.Q.value = 1.1;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0.0;
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.oscSaw = ctx.createOscillator(); this.oscSaw.type = 'sawtooth';
      this.oscSqr = ctx.createOscillator(); this.oscSqr.type = 'square';
      this.oscSub = ctx.createOscillator(); this.oscSub.type = 'sine';
      const gSqr = ctx.createGain(); gSqr.gain.value = 0.35;
      const gSub = ctx.createGain(); gSub.gain.value = 0.7;
      this.oscSaw.connect(this.engineFilter);
      this.oscSqr.connect(gSqr); gSqr.connect(this.engineFilter);
      this.oscSub.connect(gSub); gSub.connect(this.engineFilter);
      this.oscSaw.start(); this.oscSqr.start(); this.oscSub.start();

      // shared noise buffer
      const len = ctx.sampleRate * 2;
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let seed = 22222;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        data[i] = (seed / 4294967296) * 2 - 1;
      }
      // tire noise (bandpass)
      this.tireSrc = ctx.createBufferSource();
      this.tireSrc.buffer = this.noiseBuffer; this.tireSrc.loop = true;
      this.tireFilter = ctx.createBiquadFilter();
      this.tireFilter.type = 'bandpass'; this.tireFilter.frequency.value = 900; this.tireFilter.Q.value = 0.7;
      this.tireGain = ctx.createGain(); this.tireGain.gain.value = 0;
      this.tireSrc.connect(this.tireFilter); this.tireFilter.connect(this.tireGain); this.tireGain.connect(this.master);
      this.tireSrc.start();
      // wind noise (lowpass)
      this.windSrc = ctx.createBufferSource();
      this.windSrc.buffer = this.noiseBuffer; this.windSrc.loop = true; this.windSrc.playbackRate.value = 0.55;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'lowpass'; this.windFilter.frequency.value = 420;
      this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
      this.windSrc.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
      this.windSrc.start();

      // siren (only audible when police pursuing nearby)
      this.sirenOsc = ctx.createOscillator(); this.sirenOsc.type = 'triangle'; this.sirenOsc.frequency.value = 820;
      this.sirenLFO = ctx.createOscillator(); this.sirenLFO.frequency.value = 0.75;
      this.sirenLfoGain = ctx.createGain(); this.sirenLfoGain.gain.value = 170;
      this.sirenLFO.connect(this.sirenLfoGain); this.sirenLfoGain.connect(this.sirenOsc.frequency);
      this.sirenGain = ctx.createGain(); this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain); this.sirenGain.connect(this.master);
      this.sirenOsc.start(); this.sirenLFO.start();

      this.ready = true;
    } catch (e) {
      this.ready = false;
    }
  }

  resume() {
    if (this.ready && this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setVolume(v, muted) {
    this.volume = clamp(v, 0, 1);
    this.muted = !!muted;
    if (this.ready && this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume * 0.9, this.ctx.currentTime, 0.05);
    }
  }

  // state: {rpm, throttle, speedKph, slip, load} extra: {sirenLevel 0..1, interior bool}
  update(state, extra = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const rpm = Math.max(0, state.rpm || 0);
    const fundamental = clamp(rpm * 0.062, 0, 700);
    const interior = !!extra.interior;
    this.oscSaw.frequency.setTargetAtTime(Math.max(20, fundamental), t, 0.03);
    this.oscSqr.frequency.setTargetAtTime(Math.max(12, fundamental * 0.5), t, 0.03);
    this.oscSub.frequency.setTargetAtTime(Math.max(10, fundamental * 0.5), t, 0.03);
    const loadGain = 0.028 + (state.throttle || 0) * 0.085 + clamp(rpm / 9000, 0, 1) * 0.03;
    this.engineGain.gain.setTargetAtTime(loadGain * (interior ? 1.25 : 0.8), t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(280 + (state.throttle || 0) * 1500 + rpm * 0.16, t, 0.08);
    const speed = Math.abs(state.speedKph || 0);
    const tire = speed > 8 ? clamp((state.slip || 0) * 0.55, 0, 0.5) * clamp(speed / 120, 0, 1) : 0;
    this.tireGain.gain.setTargetAtTime(tire * 0.5, t, 0.09);
    this.tireFilter.frequency.setTargetAtTime(700 + speed * 6, t, 0.1);
    const wind = clamp(Math.pow(speed / 200, 2) * 0.34, 0, 0.3) * (interior ? 0.45 : 1);
    this.windGain.gain.setTargetAtTime(wind, t, 0.12);
    this.sirenGain.gain.setTargetAtTime(clamp(extra.sirenLevel || 0, 0, 1) * 0.055, t, 0.15);
  }

  silence() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, t, 0.05);
    this.tireGain.gain.setTargetAtTime(0, t, 0.05);
    this.windGain.gain.setTargetAtTime(0, t, 0.05);
    this.sirenGain.gain.setTargetAtTime(0, t, 0.05);
  }
}
