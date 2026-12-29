// Procedural sky colour model for environment reflections (task
// 5.5.1.1 prototype): pure hour -> gradient stops + sun glow params.
// main.js paints these into a canvas equirect texture assigned to
// scene.environment (three core supports equirect env maps directly).
// Honest v1 limits: stylised gradient sky (no clouds/stars), painted
// per 30-min bucket; the visible background remains the existing
// colour sky — this adds PBR reflections only.

function clamp01(v, dflt = 0) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : dflt));
}
function cleanHour(hour) {
  const h = Number.isFinite(hour) ? hour : 12;
  return ((h % 24) + 24) % 24;
}
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const scale3 = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];

// Mirrors main.js dayT curve: 1 midday, 0 midnight.
export function daylightFactor(hour) {
  const h = cleanHour(hour);
  return clamp01(1 - Math.abs(h - 12.5) / 6.5);
}
// Dusk warmth peaks at sunrise/sunset (sun elevation near 0 while up).
export function duskFactor(hour) {
  const h = cleanHour(hour);
  const elev = Math.sin(((h - 6) / 12) * Math.PI);
  return clamp01(1 - Math.abs(elev) / 0.35);
}

const NIGHT_TOP = [0.015, 0.035, 0.10];
const DAY_TOP = [0.22, 0.45, 0.85];
const NIGHT_HORIZON = [0.05, 0.08, 0.16];
const DAY_HORIZON = [0.62, 0.78, 0.95];
const DUSK_HORIZON = [0.98, 0.52, 0.22];
const DUSK_TOP = [0.20, 0.24, 0.48];

// Vertical gradient stops for the equirect canvas (at = 0 top .. 1 bottom).
export function skyGradientStops(hour) {
  const d = daylightFactor(hour);
  const dk = duskFactor(hour); // peaks at sunrise/sunset, 0 at noon & midnight
  const top = lerp3(lerp3(NIGHT_TOP, DAY_TOP, d), DUSK_TOP, dk * 0.4);
  const horizon = lerp3(lerp3(NIGHT_HORIZON, DAY_HORIZON, d), DUSK_HORIZON, dk * 0.85);
  const mid = scale3(lerp3(top, horizon, 0.55), 1.08);
  const ground = scale3(horizon, 0.42);
  return [
    { at: 0, color: top },
    { at: 0.45, color: mid },
    { at: 0.72, color: horizon },
    { at: 1, color: ground },
  ];
}

// Sun glow placement/intensity for the equirect canvas.
export function sunGlow(hour) {
  const h = cleanHour(hour);
  const elev = Math.sin(((h - 6) / 12) * Math.PI);
  return {
    // u in [0,1): east (sunrise) -> west (sunset) across the daytime arc
    u: (((h - 6) / 12) % 1 + 1) % 1,
    v: 0.5 - clamp01((elev + 0.1) / 1.1) * 0.28, // canvas v from top
    intensity: clamp01(elev),
  };
}
