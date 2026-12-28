// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Procedural Web Audio synthesizer for Drive America:
 * - Engine harmonics (RPM + throttle reactive)
 * - Wind rush (speed reactive)
 * - Tire / gravel scrub (surface + lateral G + brake reactive)
 * Zero external audio files; safe silent fallback if AudioContext is unavailable.
 */

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let engOsc1 = null;
  let engOsc2 = null;
  let engFilter = null;
  let engGain = null;
  let windGain = null;
  let windFilter = null;
  let tireGain = null;
  let tireFilter = null;
  let muted = false;
  let initialized = false;

  function makeNoiseBuffer(audioCtx) {
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function start() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    if (typeof window === 'undefined') return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;

    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.35;
      master.connect(ctx.destination);

      // Engine synth
      engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 320;
      engFilter.Q.value = 2.5;

      engGain = ctx.createGain();
      engGain.gain.value = 0.08;

      engOsc1 = ctx.createOscillator();
      engOsc1.type = 'sawtooth';
      engOsc1.frequency.value = 60;

      engOsc2 = ctx.createOscillator();
      engOsc2.type = 'triangle';
      engOsc2.frequency.value = 120;

      engOsc1.connect(engFilter);
      engOsc2.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);
      engOsc1.start();
      engOsc2.start();

      // Wind & tire noise loops
      const noiseBuf = makeNoiseBuffer(ctx);

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 400;
      windFilter.Q.value = 0.6;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();

      const tireSrc = ctx.createBufferSource();
      tireSrc.buffer = noiseBuf;
      tireSrc.loop = true;
      tireFilter = ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 1100;
      tireFilter.Q.value = 1.1;
      tireGain = ctx.createGain();
      tireGain.gain.value = 0;
      tireSrc.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(master);
      tireSrc.start();

      initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  function update(state, paused = false) {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    const targetMaster = paused || muted ? 0 : 0.35;
    master.gain.setTargetAtTime(targetMaster, now, 0.05);

    const speedAbs = Math.abs(state.speed);
    const rpmNorm = Math.max(0, Math.min(1, (state.rpm - 700) / 6000));

    // Engine pitch & timbre
    const baseHz = 38 + rpmNorm * 135;
    engOsc1.frequency.setTargetAtTime(baseHz, now, 0.03);
    engOsc2.frequency.setTargetAtTime(baseHz * 1.99, now, 0.03);
    engFilter.frequency.setTargetAtTime(220 + rpmNorm * 900 + state.throttle * 420, now, 0.04);
    engGain.gain.setTargetAtTime(0.08 + state.throttle * 0.14, now, 0.04);

    // Wind rush
    const windLevel = Math.min(0.22, (speedAbs / 55) * 0.22);
    windFilter.frequency.setTargetAtTime(280 + speedAbs * 18, now, 0.08);
    windGain.gain.setTargetAtTime(windLevel, now, 0.08);

    // Tire scrub / gravel crunch
    const offRoad = state.surface !== 'asphalt' ? 1 : 0;
    const slip = Math.max(
      Math.min(1, Math.abs(state.latG) * 0.8),
      state.handbrake * 0.9,
      offRoad * Math.min(1, speedAbs / 12)
    );
    tireFilter.frequency.setTargetAtTime(offRoad ? 650 : 1250, now, 0.05);
    tireGain.gain.setTargetAtTime(slip * (speedAbs > 1.5 ? 0.18 : 0), now, 0.04);
  }

  function setMuted(val) {
    muted = !!val;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.35, ctx.currentTime, 0.04);
    }
  }

  function isMuted() {
    return muted;
  }

  function destroy() {
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
    initialized = false;
  }

  return { start, update, setMuted, isMuted, destroy };
}
