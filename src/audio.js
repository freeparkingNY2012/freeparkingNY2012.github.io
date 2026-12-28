// Procedural WebAudio: engine (oscillator stack by RPM/load), tyre/wind noise,
// rain noise, collision thud. No audio assets, no network. Starts on user gesture.

// Hood/driver-eye is the interior: engine highs are muffled while wind and
// rain are damped. Chase/cinematic retain the exterior mix. These are mix
// profiles, not a claim of positional/HRTF audio.
export const ACOUSTIC_PROFILES = Object.freeze({
  exterior: Object.freeze({
    engineGain: 1.0, engineCutoff: 900, windGain: 1.0, rainGain: 1.0,
    noiseCutoff: 700, rainCutoff: 1800,
  }),
  interior: Object.freeze({
    engineGain: 1.18, engineCutoff: 650, windGain: 0.38, rainGain: 0.62,
    noiseCutoff: 420, rainCutoff: 1100,
  }),
});

export function acousticProfile(camera = 'chase') {
  return camera === 'hood' ? { ...ACOUSTIC_PROFILES.interior } : { ...ACOUSTIC_PROFILES.exterior };
}

export function blendAcousticProfile(exterior, interior, amount) {
  const t = Math.max(0, Math.min(1, Number.isFinite(amount) ? amount : 0));
  const out = {};
  for (const key of Object.keys(exterior)) out[key] = exterior[key] + (interior[key] - exterior[key]) * t;
  return out;
}

function setTarget(param, value, time, constant = 0.08) {
  if (!param) return;
  if (typeof param.setTargetAtTime === 'function') param.setTargetAtTime(value, time, constant);
  else param.value = value;
}

export class GameAudio {
  constructor() {
    this.ctx = null; this.master = null; this.engineOsc = null; this.engineOsc2 = null;
    this.engineGain = null; this.engineFilter = null; this.noiseGain = null; this.noiseFilter = null;
    this.rainGain = null; this.rainFilter = null;
    this.muted = false; this.volume = 0.7; this.started = false;
    this.acousticBlend = 0;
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
      this.engineFilter = this.ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = ACOUSTIC_PROFILES.exterior.engineCutoff;
      this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineOsc.start(); this.engineOsc2.start();

      // Shared white-noise buffer for tyre/wind/rain.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const mkNoise = (gainVal, freq) => {
        const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
        const gain = this.ctx.createGain(); gain.gain.value = gainVal;
        src.connect(filter); filter.connect(gain); gain.connect(this.master); src.start();
        return { gain, filter };
      };
      const noise = mkNoise(0.0, ACOUSTIC_PROFILES.exterior.noiseCutoff);
      this.noiseGain = noise.gain; this.noiseFilter = noise.filter;
      const rain = mkNoise(0.0, ACOUSTIC_PROFILES.exterior.rainCutoff);
      this.rainGain = rain.gain; this.rainFilter = rain.filter;
      this.started = true;
    } catch { this.ctx = null; }
  }
  applyMute() {
    if (!this.master) return;
    setTarget(this.master.gain, this.muted ? 0 : this.volume * 0.5, this.ctx?.currentTime || 0, 0.03);
  }
  setMuted(m) { this.muted = m; this.applyMute(); }
  setVolume(v) { this.volume = v; this.applyMute(); }
  update({ rpm = 0, load = 0, speed = 0, baseHz = 55, offroad = 0, raining = false, camera = 'chase', interior, dt = 1 / 60 }) {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    const targetInterior = typeof interior === 'boolean' ? (interior ? 1 : 0)
      : typeof interior === 'number' && Number.isFinite(interior) ? Math.max(0, Math.min(1, interior))
      : camera === 'hood' ? 1 : 0;
    // A short exponential blend plus Web Audio parameter smoothing avoids clicks
    // when cycling cameras, while retaining the live RPM/load/noise telemetry.
    // Numeric interior values are accepted for compatibility with mix callers.
    const step = Math.max(0, Math.min(1, (Number.isFinite(dt) ? dt : 1 / 60) * 6));
    this.acousticBlend += (targetInterior - this.acousticBlend) * step;
    const mix = blendAcousticProfile(ACOUSTIC_PROFILES.exterior, ACOUSTIC_PROFILES.interior, this.acousticBlend);
    const hz = Math.max(30, baseHz + (Math.max(0, rpm) / 60) * 1.6);
    this.engineOsc.frequency.setTargetAtTime(hz, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(hz * 0.5 + 2, t, 0.05);
    setTarget(this.engineFilter.frequency, mix.engineCutoff, t, 0.12);
    setTarget(this.engineGain.gain, (0.05 + Math.max(0, load) * 0.16) * mix.engineGain, t, 0.08);
    const wind = Math.min(0.22, Math.abs(speed) * 0.0035 + Math.max(0, offroad) * 0.05) * mix.windGain;
    setTarget(this.noiseFilter.frequency, mix.noiseCutoff, t, 0.15);
    setTarget(this.noiseGain.gain, wind, t, 0.15);
    setTarget(this.rainFilter.frequency, mix.rainCutoff, t, 0.2);
    setTarget(this.rainGain.gain, (raining ? 0.10 : 0.0) * mix.rainGain, t, 0.3);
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
