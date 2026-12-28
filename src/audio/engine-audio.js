/**
 * Zero-asset procedural Web Audio API engine note synthesizer.
 */
export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.oscMain = null;
    this.oscSub = null;
    this.gain = null;
    this.filter = null;
    this.started = false;
  }

  unlock() {
    if (this.started || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.oscMain = this.ctx.createOscillator();
      this.oscSub = this.ctx.createOscillator();
      this.filter = this.ctx.createBiquadFilter();
      this.gain = this.ctx.createGain();

      this.oscMain.type = 'sawtooth';
      this.oscSub.type = 'triangle';
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 320;
      this.gain.gain.value = 0.0;

      this.oscMain.connect(this.filter);
      this.oscSub.connect(this.filter);
      this.filter.connect(this.gain);
      this.gain.connect(this.ctx.destination);

      this.oscMain.start();
      this.oscSub.start();
      this.started = true;
    } catch {
      this.started = false;
    }
  }

  update(rpm, throttle, enabled) {
    if (!this.started || !this.ctx) return;
    if (!enabled) {
      this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      return;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const freq = Math.max(38, rpm * 0.022);
    this.oscMain.frequency.setTargetAtTime(freq, now, 0.04);
    this.oscSub.frequency.setTargetAtTime(freq * 0.5, now, 0.04);
    this.filter.frequency.setTargetAtTime(220 + rpm * 0.09 + throttle * 420, now, 0.05);
    this.gain.gain.setTargetAtTime(0.03 + throttle * 0.05, now, 0.05);
  }
}
