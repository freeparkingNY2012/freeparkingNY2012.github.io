/**
 * Deterministic intersection traffic-signal phase state machine.
 * Requirements: SPEC §3.3 (Traffic lights and signs, intersections & right-of-way)
 * Pure DOM-free module.
 */

export function createSignalController({
  greenSec = 14,
  yellowSec = 3,
  allRedSec = 1.5,
  offsetSec = 0,
} = {}) {
  const g = Math.max(2, greenSec);
  const y = Math.max(1, yellowSec);
  const r = Math.max(0.5, allRedSec);
  const cycleSec = 2 * (g + y + r);
  const t = ((offsetSec % cycleSec) + cycleSec) % cycleSec;
  return { greenSec: g, yellowSec: y, allRedSec: r, cycleSec, elapsedSec: t };
}

export function stepSignalController(ctrl, dt) {
  const step = Math.max(0, Number.isFinite(dt) ? dt : 0);
  ctrl.elapsedSec = (ctrl.elapsedSec + step) % ctrl.cycleSec;
  return getSignalPhases(ctrl);
}

export function getSignalPhases(ctrl) {
  const { elapsedSec: t, greenSec: g, yellowSec: y, allRedSec: r } = ctrl;
  const half = g + y + r;

  if (t < g) return { ns: 'green', ew: 'red', remainingSec: g - t };
  if (t < g + y) return { ns: 'yellow', ew: 'red', remainingSec: g + y - t };
  if (t < half) return { ns: 'red', ew: 'red', remainingSec: half - t };

  const t2 = t - half;
  if (t2 < g) return { ns: 'red', ew: 'green', remainingSec: g - t2 };
  if (t2 < g + y) return { ns: 'red', ew: 'yellow', remainingSec: g + y - t2 };
  return { ns: 'red', ew: 'red', remainingSec: half - t2 };
}
