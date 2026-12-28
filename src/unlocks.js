// Garage collection unlocks (task 8.2.2.1 remainder, issue #16).
// Pure module — no three.js, no DOM. Requirements are judged against the
// already-banked lifetime progress fields (distanceMi / topSpeedMph /
// drives, see src/save.js sanitizeProgress), so no save-schema change is
// needed. The default vehicle is always unlocked: the player can never
// be locked out of driving. Unknown vehicle ids (future catalogue
// entries) are treated as unlocked so new content fails open.
import { sanitizeProgress } from './save.js';

// metric: progress field name; required: threshold in that metric's unit.
export const UNLOCK_REQUIREMENTS = {
  'daily-awn': null, // always available
  'muscle-rwd': { metric: 'drives', required: 1 }, // complete one drive
  'hot-hatch': { metric: 'distanceMi', required: 5 },
  'supercar-rwd': { metric: 'topSpeedMph', required: 110 },
  'patrol-suv': { metric: 'distanceMi', required: 25 },
};
const METRIC_LABELS = {
  distanceMi: 'miles driven (lifetime)',
  topSpeedMph: 'top speed reached (lifetime)',
  drives: 'drives completed (lifetime)',
};
const fmt = (metric, v) => (metric === 'drives' ? String(Math.floor(v)) : v.toFixed(1));

export function unlockStatus(id, progress) {
  const p = sanitizeProgress(progress);
  const req = UNLOCK_REQUIREMENTS[id];
  if (!req) return { unlocked: true, metric: null, current: 0, required: 0, fraction: 1 };
  const current = p[req.metric] || 0;
  return {
    unlocked: current >= req.required,
    metric: req.metric,
    current,
    required: req.required,
    fraction: Math.max(0, Math.min(1, current / req.required)),
  };
}

export function isVehicleUnlocked(id, progress) {
  return unlockStatus(id, progress).unlocked;
}

// Human-readable requirement line for locked vehicles; '' when unlocked.
export function unlockLabel(id, progress) {
  const st = unlockStatus(id, progress);
  if (st.unlocked || !st.metric) return '';
  return `Locked — ${METRIC_LABELS[st.metric]}: ${fmt(st.metric, st.current)} / ${fmt(st.metric, st.required)}`;
}

// First unlocked id in `ids` order; ids[0] if none qualify (defensive:
// the default vehicle should always be in the list and unlocked);
// null for an empty list.
export function firstUnlockedVehicleId(progress, ids) {
  if (!Array.isArray(ids) || !ids.length) return null;
  for (const id of ids) if (isVehicleUnlocked(id, progress)) return id;
  return ids[0];
}
