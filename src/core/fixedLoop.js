// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Fixed-timestep simulation accumulator decoupled from rendering.
 * Default 120 Hz (dt = 1/120). Clamps frame delta to prevent spiral of death.
 */

export function createFixedLoop({ hz = 120, maxFrameDt = 0.05, step }) {
  const dt = 1 / hz;
  let accumulator = 0;
  let steps = 0;

  return {
    dt,
    hz,
    get steps() {
      return steps;
    },
    advance(frameDt) {
      const clamped = Math.min(Math.max(frameDt, 0), maxFrameDt);
      accumulator += clamped;
      let count = 0;
      while (accumulator >= dt) {
        step(dt);
        accumulator -= dt;
        count++;
        steps++;
      }
      return { steps: count, alpha: accumulator / dt };
    },
    reset() {
      accumulator = 0;
      steps = 0;
    },
  };
}
