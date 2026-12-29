/**
 * Deterministic telemetry & input replay recorder.
 * Requirements: SPEC §6.15 (Validation, telemetry, repeatability)
 * Pure DOM-free module.
 */

export class ReplayRecorder {
  constructor(seed = 1776, fixedDt = 1 / 120) {
    this.seed = seed | 0;
    this.fixedDt = fixedDt;
    this.frames = [];
  }

  record(controls, telemetry = null) {
    this.frames.push({
      t: this.frames.length,
      c: {
        throttle: controls.throttle || 0,
        brake: controls.brake || 0,
        steer: controls.steer || 0,
        handbrake: Boolean(controls.handbrake),
      },
      s: telemetry
        ? {
            speedMs: telemetry.speedMs ?? 0,
            rpm: telemetry.rpm ?? 0,
            gear: telemetry.gear ?? 1,
          }
        : null,
    });
  }

  toJSON() {
    return JSON.stringify({ seed: this.seed, fixedDt: this.fixedDt, frames: this.frames });
  }

  static fromJSON(json) {
    const parsed = JSON.parse(json);
    const rec = new ReplayRecorder(parsed.seed, parsed.fixedDt);
    rec.frames = Array.isArray(parsed.frames) ? parsed.frames : [];
    return rec;
  }
}
