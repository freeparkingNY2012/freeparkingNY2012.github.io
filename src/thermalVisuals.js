// Pure thermal-visual mappings (task 3.2.2.2): brake-disc glow and tyre
// deformation derived from the physics thermal state (brakeTemp,
// suspTravel) shipped in v0.2.1/v0.2.3. No three.js, no DOM — the
// renderer in main.js consumes these numbers for player/police cars.

function clamp01(v) { return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0)); }
function smooth01(v) { const t = clamp01(v); return t * t * (3 - 2 * t); }

// Brake glow 0..1: discs only read hot above brakeTemp ~0.5, brightest
// near 0.95. Braking now shows full glow; rolling hot stays bright;
// sitting still and not braking dims (driver stopped, discs hidden
// behind stationary wheels less noticeable) but never fully hides heat.
export function brakeGlowIntensity(brakeTemp, braking, speedAbs) {
  const heat = smooth01(((Number.isFinite(brakeTemp) ? brakeTemp : 0) - 0.5) / 0.45);
  if (heat <= 0) return 0;
  const activity = braking ? 1 : (Math.abs(speedAbs || 0) > 2 ? 0.85 : 0.55);
  return heat * activity;
}

// Emissive colour ramp for hot steel: black -> dull red -> orange.
export function glowColorRGB(intensity) {
  const t = clamp01(intensity);
  if (t < 0.5) { const k = t / 0.5; return [0.45 * k, 0.02 * k, 0]; }
  const k = (t - 0.5) / 0.5;
  return [0.45 + 0.55 * k, 0.02 + 0.3 * k, 0];
}

// Tyre deformation from suspension compression (m): past initial
// compliance the carcass squashes vertically and bulges sideways.
// Returns scales for the (non-spinning) wheel steer group.
export function tyreDeform(travelM) {
  const travel = Number.isFinite(travelM) ? travelM : 0.07;
  const squash = Math.max(0, Math.min(0.12, (travel - 0.04) * 0.55));
  const scaleY = 1 - squash;
  return { scaleY, scaleXZ: 1 + squash * 0.5 };
}

// Convenience bundle for one vehicle state (player/police physics).
export function thermalVisualState(state, speedAbs) {
  const glow = brakeGlowIntensity(state.brakeTemp, (state.brake || 0) > 0.05, speedAbs ?? Math.abs(state.speed || 0));
  const travels = Array.isArray(state.suspTravel) ? state.suspTravel : [0.07, 0.07, 0.07, 0.07];
  return {
    glow,
    glowRGB: glowColorRGB(glow),
    // per-wheel deform scales [FL, FR, RL, RR]
    deform: travels.map(travel => tyreDeform(travel)),
  };
}
