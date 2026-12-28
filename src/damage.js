// Pure impact-damage model (task 4.10.2.1): damage 0..1 accumulated from
// collision impact speeds (main.js prop/traffic collision sites supply
// the pre-damp impact speed). Gentle taps are free; fast hits cost real
// capability — grip and power derate, paint darkens. Repair rule (owned
// by main.js): entering the garage resets damage to 0. Steering pull is
// deliberately out of scope for the bicycle model.

function clamp01(v) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

// One impact: free below 2 m/s, then growing cost; a single hit can add
// at most 0.35 so no one crash totals the car instantly.
export function impactDamageStep(damage, impactSpeedAbs) {
  const d0 = clamp01(damage);
  const v = Math.max(0, Math.abs(Number.isFinite(impactSpeedAbs) ? impactSpeedAbs : 0));
  const excess = Math.max(0, v - 2);
  const add = Math.min(0.35, excess * excess * 0.0012 + excess * 0.004);
  return clamp01(d0 + add);
}

// Capability derates at a given damage level. Unity at damage 0.
export function damageFactors(damage) {
  const d = clamp01(damage);
  return {
    grip: 1 - 0.25 * d,
    power: 1 - 0.30 * d,
  };
}

// Paint darkening: lerp toward bent-dark steel, capped at 50% blend so
// the car colour remains identifiable. baseRGB [r,g,b] 0..1.
const DAMAGED_RGB = [0.12, 0.10, 0.09];
export function damageTint(damage, baseRGB) {
  const d = clamp01(damage);
  const k = d * 0.5;
  const base = Array.isArray(baseRGB) ? baseRGB : [1, 1, 1];
  return base.map((c, i) => {
    const v = Number.isFinite(c) ? Math.max(0, Math.min(1, c)) : 1;
    return v + (DAMAGED_RGB[i] - v) * k;
  });
}
