// Procedural WebAudio: engine (oscillator stack by RPM/load), tyre/wind noise,
// rain noise, collision thud. No audio assets, no network. Starts on user gesture.
export class GameAudio {
  constructor() {
    this.ctx = null; this.master = null; this.engineOsc = null; this.engineOsc2 = null;
    this.engineGain = null; this.noiseGain = null; this.rainGain = null;
    this.muted = false; this.volume = 0.7; this.started = false;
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

      // Cabin EQ: engineGain -> cabinFilter -> master. Interior = muffled top end.
      this.cabinFilter = this.ctx.createBiquadFilter(); this.cabinFilter.type = 'lowpass';
      this.cabinFilter.frequency.value = 900; // interior default until update() says otherwise
      this.cabinFilter.connect(this.master);
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.0;
      this.engineGain.connect(this.cabinFilter);
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
      this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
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
  update({ rpm, load, speed, baseHz = 55, offroad = 0, raining = false, interior = true }) {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    // Interior/exterior mix: cabin muffle + slight presence boost through the glass-free exterior.
    if (this.cabinFilter) {
      this.cabinFilter.frequency.setTargetAtTime(interior ? 750 : 5200, t, 0.12);
      this.engineGain.gain.setTargetAtTime(interior ? (0.05 + load * 0.16) : (0.03 + load * 0.12), t, 0.08);
    }
    const hz = Math.max(30, baseHz + (rpm / 60) * 1.6);
    this.engineOsc.frequency.setTargetAtTime(hz, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(hz * 0.5 + 2, t, 0.05);
    const wind = Math.min(0.22, Math.abs(speed) * 0.0035 + offroad * 0.05) * (interior ? 0.75 : 1.25);
    this.noiseGain.gain.setTargetAtTime(wind, t, 0.15);
    this.rainGain.gain.setTargetAtTime(raining ? 0.10 : 0.0, t, 0.3);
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
