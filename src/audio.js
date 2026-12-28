// Procedural WebAudio: engine (oscillator stack by RPM/load), tyre/wind noise,
// rain noise, collision thud. No audio assets, no network. Starts on user gesture.
//
// Task 7.4.2.1 (AUD-003): spatial / interior-exterior mix.
// - Pure helpers below (interiorMixForCamera, surfaceNoiseMix,
//   spatialGainForDistance, spatialMixForSource, rankSpatialSources,
//   externalEngineHz) are unit-tested without a browser.
// - The engine chain owns a persistent lowpass whose cutoff follows the
//   camera: hood/cockpit = muffled interior, chase/cinematic = open exterior.
//   All parameter changes use setTargetAtTime smoothing so camera switches
//   and source pans never click/pop.
// - Nearby traffic cars and the active patrol car get pooled positional
//   engine voices (StereoPanner + distance gain). There is no siren synth in
//   the shipped game, so the patrol source is its engine voice only; the
//   light bar remains a visual cue (documented in CURRENT_STATE).

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => clamp(Number.isFinite(v) ? v : 0, 0, 1);

export const SPATIAL_AUDIO = Object.freeze({
  referenceDistanceM: 10,
  maxDistanceM: 190,
  fadeStartM: 140,
  voiceLimit: 4,
});

// Camera-dependent interior/exterior mix. `cockpit` is accepted as an
// interior alias for the in-flight cockpit work (#9); unknown cameras fall
// back to the exterior chase mix.
export function interiorMixForCamera(camera) {
  const cam = typeof camera === 'string' ? camera.toLowerCase() : '';
  if (cam === 'hood' || cam === 'cockpit' || cam === 'interior') {
    return {
      name: 'interior', interior: 1,
      engineCutoffHz: 650, engineGainScale: 0.82,
      noiseCutoffHz: 480, windGainScale: 0.55, skidGainScale: 0.45,
      rainCutoffHz: 900, rainGainScale: 0.45,
    };
  }
  if (cam === 'cinematic' || cam === 'orbit') {
    return {
      name: 'exterior-cinematic', interior: 0,
      engineCutoffHz: 3200, engineGainScale: 1.08,
      noiseCutoffHz: 1400, windGainScale: 1.1, skidGainScale: 1.1,
      rainCutoffHz: 2100, rainGainScale: 1.05,
    };
  }
  return {
    name: 'exterior', interior: 0,
    engineCutoffHz: 2600, engineGainScale: 1.0,
    noiseCutoffHz: 1100, windGainScale: 1.0, skidGainScale: 1.0,
    rainCutoffHz: 1800, rainGainScale: 1.0,
  };
}

// Tyre/wind/skid/rain gains from physics state. `offroad` is a 0..1 level
// (surface roughness contribution), `slip` is the 0..1 slip proxy already
// maintained by the physics step. All returned gains are bounded.
export function surfaceNoiseMix({ speed = 0, slip = 0, offroad = 0, raining = false, camera = 'chase' } = {}) {
  const mix = interiorMixForCamera(camera);
  const v = Math.abs(Number.isFinite(speed) ? speed : 0);
  const offroadLevel = clamp01(offroad);
  const speedGate = clamp01((v - 1.5) / 3);
  const windRaw = clamp(v * 0.0030 + offroadLevel * 0.055, 0, 0.24);
  const skidRaw = clamp01(slip) * speedGate;
  return {
    windGain: windRaw * mix.windGainScale,
    skidGain: 0.18 * skidRaw * mix.skidGainScale,
    rainGain: raining ? 0.10 * mix.rainGainScale : 0,
  };
}

// Monotonic distance falloff: 1 at the listener, smooth fade to silence at
// maxDistanceM. Always within [0, 1].
export function spatialGainForDistance(distanceM, opts = {}) {
  const ref = Math.max(0.1, Number.isFinite(opts.referenceDistanceM) ? opts.referenceDistanceM : SPATIAL_AUDIO.referenceDistanceM);
  const maxD = Math.max(ref + 1, Number.isFinite(opts.maxDistanceM) ? opts.maxDistanceM : SPATIAL_AUDIO.maxDistanceM);
  const fadeStart = clamp(Number.isFinite(opts.fadeStartM) ? opts.fadeStartM : SPATIAL_AUDIO.fadeStartM, 0, maxD);
  const d = Number.isFinite(distanceM) ? Math.max(0, distanceM) : maxD;
  if (d >= maxD) return 0;
  const shaped = Math.pow(ref / (ref + d), 1.5);
  let fade = 1;
  if (d > fadeStart) {
    const t = clamp01((d - fadeStart) / (maxD - fadeStart));
    fade = 1 - t * t * (3 - 2 * t);
  }
  return clamp01(shaped * fade);
}

// World convention (matches src/main.js hood camera): heading 0 faces +Z,
// forward = (sin(h), cos(h)) in xz, and the driver's right is
// (-cos(h), sin(h)) — facing +Z (south), right is -X (west).
// A source dead ahead pans centre; a source on the right pans +1.
export function spatialMixForSource(source, listener) {
  const sx = source && Number.isFinite(source.x) ? source.x : 0;
  const sz = source && Number.isFinite(source.z) ? source.z : 0;
  const lx = listener && Number.isFinite(listener.x) ? listener.x : 0;
  const lz = listener && Number.isFinite(listener.z) ? listener.z : 0;
  const h = listener && Number.isFinite(listener.heading) ? listener.heading : 0;
  const dx = sx - lx, dz = sz - lz;
  const d = Math.hypot(dx, dz);
  const fwdX = Math.sin(h), fwdZ = Math.cos(h);
  const rightX = -Math.cos(h), rightZ = Math.sin(h);
  let front = 1, side = 0;
  if (d > 1e-6) {
    front = (dx / d) * fwdX + (dz / d) * fwdZ;
    side = (dx / d) * rightX + (dz / d) * rightZ;
  }
  const directional = 0.8 + 0.2 * clamp(front, -1, 1); // ahead loudest, behind still audible
  return {
    distanceM: d,
    pan: clamp(side, -1, 1),
    gain: clamp01(spatialGainForDistance(d) * directional),
    front,
    side,
  };
}

// Rank candidate world sources for the limited voice pool: loudest first.
export function rankSpatialSources(sources, listener, limit = SPATIAL_AUDIO.voiceLimit) {
  const lim = Math.max(0, Math.floor(Number.isFinite(limit) ? limit : SPATIAL_AUDIO.voiceLimit));
  if (!Array.isArray(sources) || lim === 0) return [];
  return sources
    .filter((s) => s && Number.isFinite(s.x) && Number.isFinite(s.z))
    .map((s) => {
      const mix = spatialMixForSource(s, listener);
      const level = Number.isFinite(s.level) ? clamp01(s.level) : 1;
      return { ...s, mix, effectiveGain: mix.gain * level };
    })
    .filter((s) => s.effectiveGain > 0.003)
    .sort((a, b) => (b.effectiveGain - a.effectiveGain) || (a.mix.distanceM - b.mix.distanceM))
    .slice(0, lim);
}

// Positional engine-voice pitch for a traffic/patrol source, bounded.
export function externalEngineHz({ baseHz = 55, speed = 0 } = {}) {
  const base = Number.isFinite(baseHz) ? baseHz : 55;
  const v = Math.abs(Number.isFinite(speed) ? speed : 0);
  return clamp(base + v * 4.2, 35, 260);
}

export class GameAudio {
  constructor() {
    this.ctx = null; this.master = null; this.engineOsc = null; this.engineOsc2 = null;
    this.engineGain = null; this.engineFilter = null;
    this.noiseGain = null; this.windGain = null; this.windFilter = null;
    this.skidGain = null; this.skidFilter = null;
    this.rainGain = null; this.rainFilter = null;
    this.externalVoices = new Map();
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

      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.0;
      this.engineGain.connect(this.master);
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
      this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
      // Persistent engine lowpass: cutoff follows the camera (7.4.2.1).
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 1800;
      if (this.engineFilter.Q) this.engineFilter.Q.value = 0.7;
      this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineOsc.start(); this.engineOsc2.start();

      // Shared white-noise buffer for wind / skid / rain.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const mkNoise = (gainVal, freq, q = 0.8) => {
        const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
        if (f.Q) f.Q.value = q;
        const g = this.ctx.createGain(); g.gain.value = gainVal;
        src.connect(f); f.connect(g); g.connect(this.master); src.start();
        return { gain: g, filter: f };
      };
      const wind = mkNoise(0.0, 520, 0.55);
      this.windGain = wind.gain; this.windFilter = wind.filter;
      this.noiseGain = this.windGain; // backwards-compatible alias
      const skid = mkNoise(0.0, 2100, 2.4);
      this.skidGain = skid.gain; this.skidFilter = skid.filter;
      const rain = mkNoise(0.0, 1800, 0.5);
      this.rainGain = rain.gain; this.rainFilter = rain.filter;
      this.started = true;
    } catch { this.ctx = null; }
  }
  applyMute() { if (this.master) this.master.gain.value = this.muted ? 0 : this.volume * 0.5; }
  setMuted(m) { this.muted = m; this.applyMute(); }
  setVolume(v) { this.volume = v; this.applyMute(); }

  _ensureExternalVoice(key) {
    const existing = this.externalVoices.get(key);
    if (existing) return existing;
    if (!this.ctx || !this.master) return null;
    try {
      const osc = this.ctx.createOscillator(); osc.type = 'sawtooth';
      const osc2 = this.ctx.createOscillator(); osc2.type = 'square';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 1400;
      if (filter.Q) filter.Q.value = 0.7;
      const gain = this.ctx.createGain(); gain.gain.value = 0;
      let panner = null;
      if (typeof this.ctx.createStereoPanner === 'function') {
        panner = this.ctx.createStereoPanner();
        if (panner.pan) panner.pan.value = 0;
        gain.connect(panner); panner.connect(this.master);
      } else {
        gain.connect(this.master);
      }
      osc.connect(filter); osc2.connect(filter); filter.connect(gain);
      osc.start(); osc2.start();
      const voice = { osc, osc2, filter, gain, panner };
      this.externalVoices.set(key, voice);
      return voice;
    } catch { return null; }
  }

  // Pose the pooled traffic/patrol engine voices from world sources.
  // Sources not in the ranked top set fade to silence (pool voices keep
  // running silent so re-entry is click-free). Returns the ranked sources.
  updateExternalSources(sources, listener) {
    const ranked = rankSpatialSources(sources, listener, SPATIAL_AUDIO.voiceLimit);
    if (!this.ctx || !this.started) return ranked;
    const t = this.ctx.currentTime;
    const live = new Set();
    for (const r of ranked) {
      const key = String(r.id != null ? r.id : '');
      const voice = this._ensureExternalVoice(key || `pos:${Math.round(r.x)}:${Math.round(r.z)}`);
      if (!voice) continue;
      live.add(key || `pos:${Math.round(r.x)}:${Math.round(r.z)}`);
      const hz = externalEngineHz(r);
      voice.osc.frequency.setTargetAtTime(hz, t, 0.07);
      voice.osc2.frequency.setTargetAtTime(hz * 0.5 + 2, t, 0.07);
      const level = Number.isFinite(r.level) ? clamp01(r.level) : 0.22;
      voice.gain.gain.setTargetAtTime(clamp01(r.mix.gain * level), t, 0.08);
      if (voice.panner && voice.panner.pan) {
        voice.panner.pan.setTargetAtTime(clamp(r.mix.pan, -0.92, 0.92), t, 0.06);
      }
    }
    for (const [key, voice] of this.externalVoices) {
      if (!live.has(key)) voice.gain.gain.setTargetAtTime(0, t, 0.12);
    }
    return ranked;
  }

  silenceExternalSources() {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    for (const voice of this.externalVoices.values()) voice.gain.gain.setTargetAtTime(0, t, 0.12);
  }

  update({ rpm, load, speed, baseHz = 55, offroad = 0, raining = false, camera = 'chase', slip = 0, listener = null, externalSources = null } = {}) {
    if (!this.ctx || !this.started || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const mix = interiorMixForCamera(camera);
    const noise = surfaceNoiseMix({ speed, slip, offroad, raining, camera });
    const hz = Math.max(30, baseHz + (rpm / 60) * 1.6);
    this.engineOsc.frequency.setTargetAtTime(hz, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(hz * 0.5 + 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime((0.05 + clamp01(load) * 0.16) * mix.engineGainScale, t, 0.09);
    if (this.engineFilter) {
      const rpmLift = Math.min(450, Math.max(0, Number.isFinite(rpm) ? rpm : 0) * 0.045);
      this.engineFilter.frequency.setTargetAtTime(clamp(mix.engineCutoffHz + rpmLift, 180, 5200), t, 0.12);
    }
    const v = Math.abs(Number.isFinite(speed) ? speed : 0);
    if (this.windGain) this.windGain.gain.setTargetAtTime(noise.windGain, t, 0.16);
    if (this.windFilter) this.windFilter.frequency.setTargetAtTime(mix.noiseCutoffHz, t, 0.18);
    if (this.skidGain) this.skidGain.gain.setTargetAtTime(noise.skidGain, t, 0.06);
    if (this.skidFilter) this.skidFilter.frequency.setTargetAtTime(clamp(1900 + v * 8, 1200, 3200), t, 0.1);
    if (this.rainGain) this.rainGain.gain.setTargetAtTime(noise.rainGain, t, 0.3);
    if (this.rainFilter) this.rainFilter.frequency.setTargetAtTime(mix.rainCutoffHz, t, 0.2);
    if (Array.isArray(externalSources)) {
      this.updateExternalSources(externalSources, listener || { x: 0, z: 0, heading: 0 });
    }
  }
  thud(strength = 0.5, pan = 0) {
    if (!this.ctx || !this.started) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.6, strength), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      if (pan && typeof this.ctx.createStereoPanner === 'function') {
        const p = this.ctx.createStereoPanner();
        if (p.pan) p.pan.value = clamp(pan, -0.92, 0.92);
        o.connect(g); g.connect(p); p.connect(this.master);
      } else {
        o.connect(g); g.connect(this.master);
      }
      o.start(t); o.stop(t + 0.3);
    } catch { /* ignore */ }
  }
}
