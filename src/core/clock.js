// Drive America — fixed-timestep clock. Pure; DOM-free.
// Decouples simulation from rendering: simulation steps at a fixed rate
// regardless of frame rate, with a guard against pathological frame gaps.
DA.clock = (function () {
  "use strict";

  class FixedClock {
    constructor(stepSeconds, maxStepsPerFrame) {
      if (stepSeconds <= 0) throw new Error("clock: step must be positive");
      this.stepSeconds = stepSeconds;
      this.maxStepsPerFrame = maxStepsPerFrame || 8;
      this.accumulator = 0;
      this.elapsed = 0;
      this.stepCount = 0;
    }

    // Feed elapsed real time (seconds). Returns the number of simulation
    // steps that should run this frame.
    advance(frameSeconds) {
      // Clamp pathological frame gaps to avoid the "spiral of death".
      const clamped = Math.min(Math.max(frameSeconds, 0), this.stepSeconds * this.maxStepsPerFrame);
      this.accumulator += clamped;
      let steps = 0;
      while (this.accumulator >= this.stepSeconds && steps < this.maxStepsPerFrame) {
        this.accumulator -= this.stepSeconds;
        this.elapsed += this.stepSeconds;
        this.stepCount += 1;
        steps += 1;
      }
      if (this.accumulator > this.stepSeconds) {
        // Overflow guard: drop excess to stay resynced.
        this.accumulator = 0;
      }
      return steps;
    }

    // Milliseconds of simulation time elapsed.
    get elapsedMs() { return this.elapsed * 1000; }
  }

  return { FixedClock };
})();
