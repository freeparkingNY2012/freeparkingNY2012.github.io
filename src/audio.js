// Procedural WebAudio: engine (oscillator stack by RPM/load), tyre/wind noise,
// rain noise, collision thud. No audio assets, no network. Starts on user gesture.

// Interior/exterior mix (task 7.4.2.1): hood/driver-eye cameras sit inside
// the cabin — muffled engine highs, engine presence up, wind/rain damped.
// Exterior cameras hear the bright, wind-exposed car. Pure mapping so the
// mix curves are unit-tested without a Web Audio context.
export function interiorForCamera(mode) {
  if (mode === 'hood') return 1;
  if (mode === 'chase') return 0.15;
  return 0; // cinematic and anything unknown: fully exterior
}
// Frame-rate-independent, bounded approach used by camera transitions.
// Exponential smoothing avoids overshoot and behaves the same whether a
// frame is 1/60 s or one second (within floating-point precision).
export function approachInterior(current, target, dt, rate = 4) {
  const unit = (v, fallback = 0) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
  const from = unit(current);
  const to = unit(target);
  const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const r = Number.isFinite(rate) ? Math.max(0, rate) : 4;
  if (step === 0 || r === 0 || from === to) return from;
  const alpha = 1 - Math.exp(-r * step);
  return from + (to - from) * alpha;
}

export function audioMix(interior, speedAbs, load) {
  const k = Math.max(0, Math.min(1, Number.isFinite(interior) ? interior : 0));
  const speed = Math.max(0, Math.abs(Number.isFinite(speedAbs) ? speedAbs : 0));
  const ld = Math.max(0, Math.min(1, Number.isFinite(load) ? load : 0));
  const lerp = (ext, int) => ext + (int - ext) * k;
  return {
    interior: k,
    engineGainScale: lerp(0.8, 1.15),
    windScale: lerp(1.0, 0.45) * (1 + Math.min(1, speed / 60) * 0.1),
    rainScale: lerp(1.0, 0.55),
    filterHz: lerp(2400, 650),
    engineBase: 0.05 + ld * 0.16,
  };
}

export class GameAudio {
  constructor() {
    this.ctx = null; this.master = null; this.engineOsc = null; this.engineOsc2 = null;
    this.engineGain = null; this.noiseGain = null; this.rainGain = null;
    this.muted = false; this.volume = 0.7; this.started = false;
    this.interior = 0; // smoothed camera-transition state, not a hard switch
  }
  start(volume = 0.7, muted = false) {
    this.volume = volume; this.muted = muted;
    if (this.started) { this.applyMute(); return; }
    const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = muted ? 0 : volume * 0.5;
      this.master.connect(this.ctx.destination);

      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.0;
      this.engineGain.connect(this.master);
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
      this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      this.engineFilter = lp;
      this.engineOsc.connect(lp); this.engineOsc2.connect(lp); lp.connect(this.engineGain);
      this.engineOsc.start(); this.engineOsc2.start();

      // Shared white-noise buffer for tyre/wind/rain.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const mkNoise = (gainVal, freq) => {
        const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
        const g = this.ctx.createGain(); g.gain.value = gainVal;
        src.connect(f); f.connect(g); g.connect(this.master); src.start();
        return g;
      };
      this.noiseGain = mkNoise(0.0, 700);   // tyre/wind
      this.rainGain = mkNoise(0.0, 1800);   // rain
      this.started = true;
    } catch { this.ctx = null; }
  }
  applyMute() { if (this.master) this.master.gain.value = this.muted ? 0 : this.volume * 0.5; }
  setMuted(m) { this.muted = m; this.applyMute(); }
  setVolume(v) { this.volume = v; this.applyMute(); }
  update({ rpm, load, speed, baseHz = 55, offroad = 0, raining = false, interior = 0, dt = 1 / 60 }) {
    this.interior = approachInterior(this.interior, interior, dt);
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    const hz = Math.max(30, baseHz + (rpm / 60) * 1.6);
    this.engineOsc.frequency.setTargetAtTime(hz, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(hz * 0.5 + 2, t, 0.05);
    // Interior/exterior mix (task 7.4.2.1): scales + engine lowpass.
    const mix = audioMix(this.interior, Math.abs(speed), load);
    this.engineGain.gain.setTargetAtTime(Math.min(0.5, mix.engineBase * mix.engineGainScale), t, 0.08);
    if (this.engineFilter) this.engineFilter.frequency.setTargetAtTime(mix.filterHz, t, 0.12);
    const wind = Math.min(0.22, Math.abs(speed) * 0.0035 + offroad * 0.05) * mix.windScale;
    this.noiseGain.gain.setTargetAtTime(Math.min(0.3, wind), t, 0.15);
    this.rainGain.gain.setTargetAtTime(raining ? 0.10 * mix.rainScale : 0.0, t, 0.3);
  }
  thud(strength = 0.5) {
    if (!this.ctx || !this.started) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.6, strength), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.3);
    } catch { /* ignore */ }
  }
}
