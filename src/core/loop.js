// Fixed-timestep simulation loop accumulator (default 120 Hz).
// Decouples physics stability from display refresh rate.

export function createFixedLoop(stepDt = 1 / 120, maxSubsteps = 8) {
  let accumulator = 0;
  let totalTime = 0;
  let stepCount = 0;

  return {
    stepDt,
    get totalTime() { return totalTime; },
    get stepCount() { return stepCount; },
    advance(frameDt, onStep) {
      const clamped = Math.min(Math.max(frameDt, 0), stepDt * maxSubsteps);
      accumulator += clamped;
      let steps = 0;
      while (accumulator >= stepDt && steps < maxSubsteps) {
        onStep(stepDt, totalTime);
        accumulator -= stepDt;
        totalTime += stepDt;
        stepCount += 1;
        steps += 1;
      }
      return {
        steps,
        alpha: accumulator / stepDt,
      };
    },
    reset() {
      accumulator = 0;
      totalTime = 0;
      stepCount = 0;
    },
  };
}
