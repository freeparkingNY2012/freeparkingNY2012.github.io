/**
 * Fixed-timestep accumulator with slow-frame recovery.
 * Requirements: SPEC §6.15 (consistent physics across frame rates).
 * Pure DOM-free module.
 */

function finiteNonNegative(value, fallback = 0) {
  return Number.isFinite(value) ? Math.max(0, value) : fallback;
}

export class FixedTimestepLoop {
  constructor(fixedDt = 1 / 120, { maxFrameDt = 0.25, maxSteps = 32 } = {}) {
    this.fixedDt = Math.max(1e-5, finiteNonNegative(fixedDt, 1 / 120));
    this.maxFrameDt = Math.max(this.fixedDt, finiteNonNegative(maxFrameDt, 0.25));
    this.maxSteps = Math.max(1, Math.floor(finiteNonNegative(maxSteps, 32)));
    this.accumulator = 0;
  }

  reset() {
    this.accumulator = 0;
  }

  /**
   * Advance once per fixed step. Returns the number of steps and any time
   * discarded to prevent a spiral of death after a long stall.
   */
  advance(frameDt, callback) {
    const dt = Math.min(this.maxFrameDt, finiteNonNegative(frameDt));
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator + 1e-12 >= this.fixedDt && steps < this.maxSteps) {
      callback(this.fixedDt, steps);
      this.accumulator -= this.fixedDt;
      steps++;
    }

    let droppedDt = 0;
    if (this.accumulator >= this.fixedDt) {
      droppedDt = this.accumulator;
      this.accumulator = 0;
    }
    return { steps, remainder: this.accumulator, droppedDt };
  }
}
