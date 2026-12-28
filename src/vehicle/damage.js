/**
 * Task 4.1.10.1 — Collision impulse and mechanical damage state.
 * Requirements: PHY-0190 series (collision & damage)
 * Pure DOM-free module.
 */

function toFinite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createDamageState() {
  return {
    front: 0,
    rear: 0,
    left: 0,
    right: 0,
    engine: 0,
    suspension: 0,
    total: 0,
  };
}

/**
 * Apply an impact at a given relative angle (0=front, PI=rear, +PI/2=right, -PI/2=left)
 * and return updated damage state.
 */
export function applyImpact(state, { impactSpeedMs = 0, relativeAngleRad = 0, severityMult = 1.0 }) {
  const speed = Math.max(0, toFinite(impactSpeedMs, 0));
  if (speed < 1.2) return state;

  const sev = clamp(toFinite(severityMult, 1.0), 0, 3);
  const delta = clamp(((speed - 1.2) / 35) * sev, 0, 0.65);

  const angle = toFinite(relativeAngleRad, 0);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  if (cosA > 0.35) state.front = clamp(state.front + delta * cosA, 0, 1);
  if (cosA < -0.35) state.rear = clamp(state.rear + delta * (-cosA), 0, 1);
  if (sinA > 0.35) state.right = clamp(state.right + delta * sinA, 0, 1);
  if (sinA < -0.35) state.left = clamp(state.left + delta * (-sinA), 0, 1);

  state.engine = clamp(state.engine + (cosA > 0.5 ? delta * 0.45 : delta * 0.08), 0, 1);
  state.suspension = clamp(state.suspension + delta * 0.3, 0, 1);
  state.total = clamp((state.front + state.rear + state.left + state.right) * 0.25, 0, 1);

  return state;
}

export function computePowerMultiplier(damageState) {
  const eng = clamp(toFinite(damageState?.engine, 0), 0, 1);
  return clamp(1 - eng * 0.55, 0.35, 1.0);
}
