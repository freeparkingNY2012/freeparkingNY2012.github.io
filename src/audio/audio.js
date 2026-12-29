// Procedural Web Audio API sound synthesizer (zero external audio files).

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let engineOsc = null;
  let engineGain = null;
  let enabled = true;
  let volume = 0.65;
  let initialized = false;

  function unlock() {
    if (initialized || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled ? volume * 0.25 : 0;
      masterGain.connect(ctx.destination);

      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.12;

      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc.start();
      initialized = true;
    } catch {
      initialized = false;
    }
  }

  return {
    unlock,
    setEnabled(flag) {
      enabled = !!flag;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(enabled ? volume * 0.25 : 0, ctx.currentTime, 0.05);
      }
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, v));
      if (masterGain && ctx && enabled) {
        masterGain.gain.setTargetAtTime(volume * 0.25, ctx.currentTime, 0.05);
      }
    },
    update(vehicle) {
      if (!initialized || !ctx || !engineOsc || !engineGain) return;
      const baseFreq = 38 + (vehicle.rpm / 1000) * 28;
      engineOsc.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.04);
      const loadGain = 0.10 + vehicle.throttle * 0.22 + (vehicle.slipMagnitude > 1.2 ? 0.08 : 0);
      engineGain.gain.setTargetAtTime(loadGain, ctx.currentTime, 0.05);
    },
  };
}
