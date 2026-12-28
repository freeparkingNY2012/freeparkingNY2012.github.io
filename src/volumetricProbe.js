// Volumetric fog-shaft evaluation (task 5.5.3.1): pure model deciding
// whether low-sun fog shafts are plausible right now, and how strong.
// Reuses the skyEnv hour model (duskFactor). This is an evaluation /
// program input only: main.js may gently deepen existing fog at peak
// and shows the tier in the debug panel — no god-ray geometry exists.
import { duskFactor } from './skyEnv.js';

const WEATHER_FACTOR = { clear: 0.35, rain: 0.8, fog: 1, storm: 0 };

function clamp01(v) { return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0)); }

// input: { hour, weather, quality, sunOccluded }
// -> { tier: 'none'|'ambient'|'shafts', intensity 0..1, reasons[] }
export function evaluateShafts(input) {
  const i = input && typeof input === 'object' ? input : {};
  const reasons = [];
  const hour = Number.isFinite(i.hour) ? i.hour : 12;
  const weather = Object.prototype.hasOwnProperty.call(WEATHER_FACTOR, i.weather) ? i.weather : 'clear';
  const quality = i.quality === 'low' || i.quality === 'medium' || i.quality === 'high' ? i.quality : 'medium';
  if (i.sunOccluded === true) {
    return { tier: 'none', intensity: 0, reasons: ['sun occluded'] };
  }
  const base = duskFactor(hour) * WEATHER_FACTOR[weather];
  const intensity = clamp01(base);
  reasons.push(`hour ${hour.toFixed(1)}, weather ${weather}, dusk ${duskFactor(hour).toFixed(2)}`);
  if (intensity < 0.12) {
    reasons.push('sun too high or air too clear for shafts');
    return { tier: 'none', intensity, reasons };
  }
  if (quality === 'low') {
    reasons.push('low quality caps shafts at ambient fog deepening');
    return { tier: 'ambient', intensity, reasons };
  }
  if (intensity >= 0.45) {
    reasons.push('low sun through haze: shafts plausible');
    return { tier: 'shafts', intensity, reasons };
  }
  reasons.push('haze present but sun not low enough for shafts');
  return { tier: 'ambient', intensity, reasons };
}
