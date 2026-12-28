/**
 * Task 4.1.4.1 — Spring/damper suspension with travel limits and bump response.
 * Requirements: PHY-0010 series (suspension)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createWheelSuspensionState(restCompressionM = 0.08) {
  return {
    compressionM: Math.max(0, toFinite(restCompressionM, 0.08)),
    velocityMs: 0,
    forceN: 0,
    bottomedOut: false,
    toppedOut: false,
  };
}

/**
 * Step one wheel corner's spring/damper suspension.
 * @returns {{ state: object, forceN: number }}
 */
export function stepWheelSuspension(state, {
  targetCompressionM,
  springRateNm = 32000,
  damperBumpNsm = 3200,
  damperReboundNsm = 4200,
  maxTravelM = 0.18,
  dt = 1 / 120,
}) {
  const stepDt = clamp(toFinite(dt, 1 / 120), 1e-5, 0.05);
  const maxT = Math.max(0.02, toFinite(maxTravelM, 0.18));
  const k = Math.max(100, toFinite(springRateNm, 32000));
  const target = clamp(toFinite(targetCompressionM, state.compressionM), 0, maxT);

  const prevComp = toFinite(state.compressionM, 0);
  const rawVel = (target - prevComp) / stepDt;
  const vel = clamp(rawVel, -5, 5);

  const damper = vel >= 0 ? Math.max(0, toFinite(damperBumpNsm, 3200)) : Math.max(0, toFinite(damperReboundNsm, 4200));
  const springForce = target * k;
  const damperForce = vel * damper;

  // Bump-stop progressive stiffening near full compression
  const bottomedOut = target >= maxT - 1e-4;
  const toppedOut = target <= 1e-4;
  const bumpStopForce = bottomedOut ? (target - (maxT - 0.02)) * k * 4.0 : 0;

  const forceN = Math.max(0, springForce + damperForce + bumpStopForce);

  state.compressionM = target;
  state.velocityMs = vel;
  state.forceN = forceN;
  state.bottomedOut = bottomedOut;
  state.toppedOut = toppedOut;

  return { state, forceN };
}
