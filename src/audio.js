// Procedural WebAudio: engine (oscillator stack by RPM/load), tyre/wind noise,
// rain noise, collision thud. No audio assets, no network. Starts on user gesture.

// Hood/driver-eye is the interior: engine highs are muffled while wind and
// rain are damped. Chase/cinematic retain the exterior mix. These profiles
// also drive the noise/rain filter channels; no positional/HRTF claim is made.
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

// Pure mapping retained for callers of the merged 7.4.2.1 API. GameAudio uses
// the same curves after applying its own smoothed interior blend.
export function interiorForCamera(mode) {
  if (mode === 'hood') return 1;
  if (mode === 'chase') return 0.15;
  return 0; // cinematic and anything unknown: fully exterior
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

function setTarget(param, value, time, constant = 0.08) {
  if (!param) return;
  if (typeof param.setTargetAtTime === 'function') param.setTargetAtTime(value, time, constant);
  else param.value = value;
}

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const unit = (value, fallback = 0) => Math.max(0, Math.min(1, finite(value, fallback)));

export class GameAudio {
  constructor() {
    this.ctx = null; this.master = null; this.engineOsc = null; this.engineOsc2 = null;
    this.engineGain = null; this.engineFilter = null; this.noiseGain = null; this.noiseFilter = null;
    this.rainGain = null; this.rainFilter = null;
    this.muted = false; this.volume = 0.7; this.started = false;
    this.acousticBlend = 0;
  }
  start(volume = 0.7, muted = false) {
    this.volume = unit(volume, 0.7); this.muted = Boolean(muted);
    if (this.started) { this.applyMute(); return; }
    const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume * 0.5;
      this.master.connect(this.ctx.destination);

      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.0;
      this.engineGain.connect(this.master);
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
      this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
      this.engineFilter = this.ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = audioMix(0, 0, 0).filterHz;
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
  setMuted(m) { this.muted = Boolean(m); this.applyMute(); }
  setVolume(v) { this.volume = unit(v, this.volume); this.applyMute(); }
  update({ rpm = 0, load = 0, speed = 0, baseHz = 55, offroad = 0, raining = false, camera = 'chase', interior, dt = 1 / 60 } = {}) {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    const targetInterior = typeof interior === 'boolean' ? (interior ? 1 : 0)
      : typeof interior === 'number' && Number.isFinite(interior) ? unit(interior)
      : camera === 'hood' ? 1 : 0;
    // Smooth the camera/mix target before writing any Web Audio parameters.
    // Numeric interior values are accepted for compatibility with mix callers.
    const step = Math.max(0, Math.min(1, finite(dt, 1 / 60) * 6));
    this.acousticBlend += (targetInterior - this.acousticBlend) * step;
    const mix = audioMix(this.acousticBlend, speed, load);
    const filters = blendAcousticProfile(ACOUSTIC_PROFILES.exterior, ACOUSTIC_PROFILES.interior, this.acousticBlend);
    const safeRpm = Math.max(0, finite(rpm));
    const safeSpeed = finite(speed);
    const safeOffroad = Math.max(0, finite(offroad));
    const hz = Math.max(30, finite(baseHz, 55) + (safeRpm / 60) * 1.6);
    this.engineOsc.frequency.setTargetAtTime(hz, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(hz * 0.5 + 2, t, 0.05);
    setTarget(this.engineFilter.frequency, mix.filterHz, t, 0.12);
    setTarget(this.engineGain.gain, Math.min(0.5, mix.engineBase * mix.engineGainScale), t, 0.08);
    const wind = Math.min(0.22, Math.abs(safeSpeed) * 0.0035 + safeOffroad * 0.05) * mix.windScale;
    setTarget(this.noiseFilter.frequency, filters.noiseCutoff, t, 0.15);
    setTarget(this.noiseGain.gain, Math.min(0.3, wind), t, 0.15);
    setTarget(this.rainFilter.frequency, filters.rainCutoff, t, 0.2);
    setTarget(this.rainGain.gain, raining ? 0.10 * mix.rainScale : 0.0, t, 0.3);
  }
  thud(strength = 0.5) {
    if (!this.ctx || !this.started) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.6, Math.max(0, finite(strength))), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.3);
    } catch { /* ignore */ }
  }
}
