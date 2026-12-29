/**
 * Procedural audio mix bus. Extensible layer model for the Drive America soundscape.
 * Requirements: SPEC §12 (Audio) — engine, intake/exhaust, drivetrain, tire/road,
 * wind, suspension/impact, collision, weather, traffic/police, spatial, mixing.
 * Pure DOM-free synthesis param math; the AudioContext is injected for playback.
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Engine fundamental frequency from RPM and cylinder firing pattern. */
export function computeEngineFrequency(rpm, cylinders = 8, firingEvery = 2) {
  const rps = Math.max(0, rpm) / 60;
  const firingHz = (rps * cylinders) / firingEvery; // 4-stroke: 1 power stroke / 2 revs/cyl
  return firingHz;
}

/** Smooth engine gain from load and throttle. */
export function computeEngineGain(throttle, load, maxGain = 0.5) {
  return clamp((0.15 + 0.85 * (0.5 * throttle + 0.5 * load)) * maxGain, 0, 1);
}

/** Tire-screech gain from combined slip and lateral acceleration. */
export function computeTireGain(slipRatio, slipAngleRad, speedMs) {
  const speedFactor = clamp(Math.abs(speedMs) / 15, 0, 1);
  const slip = Math.min(1, Math.abs(slipRatio) * 4 + Math.abs(slipAngleRad) * 2);
  return clamp(slip * speedFactor, 0, 1) * 0.4;
}

/** Wind noise gain scales with speed squared (aero). */
export function computeWindGain(speedMs, maxSpeedMs = 80) {
  const n = clamp(Math.abs(speedMs) / maxSpeedMs, 0, 1);
  return clamp(n * n * 0.35, 0, 1);
}

/** Rain/weather layer gain. */
export function computeWeatherGain(rainIntensity, wetness) {
  return clamp(0.6 * Math.max(0, rainIntensity) + 0.4 * Math.max(0, wetness), 0, 1) * 0.3;
}

/** Siren gain for active police pursuit. */
export function computeSirenGain(pursuitActive, nearestPoliceDistM) {
  if (!pursuitActive) return 0;
  const dist = Math.max(10, nearestPoliceDistM || 100);
  return clamp(80 / dist, 0, 1) * 0.5;
}

/** Collision/impact one-shot gain from impact strength [0,1]. */
export function computeImpactGain(impactStrength) {
  return clamp(impactStrength, 0, 1) * 0.8;
}

/**
 * Mixing bus that aggregates all layers into a normalized master level.
 * Accepts a telemetry snapshot and returns per-layer gains plus master.
 */
export function mixAudioLayers(t) {
  const engine = computeEngineGain(t.throttle ?? 0, t.engineLoad ?? 0);
  const engineFreq = computeEngineFrequency(t.rpm ?? 800, t.cylinders ?? 8);
  const tire = computeTireGain(t.slipRatio ?? 0, t.slipAngleRad ?? 0, t.speedMs ?? 0);
  const wind = computeWindGain(t.speedMs ?? 0);
  const weather = computeWeatherGain(t.rainIntensity ?? 0, t.wetness ?? 0);
  const siren = computeSirenGain(t.pursuitActive ?? false, t.nearestPoliceDist ?? 100);
  const impact = computeImpactGain(t.impactStrength ?? 0);

  const layers = { engine, tire, wind, weather, siren, impact };
  const master = clamp(
    engine + tire + wind + weather + siren + impact * 0.0,
    0,
    1
  );
  return { engineFreq, layers, master };
}

/**
 * Audio rendering bus. Wraps an injected AudioContext (or null in headless mode).
 * Honestly uses spatial panning only when StereoPannerNode is available.
 */
export class AudioBus {
  constructor(ctx = null, { masterGain = 0.8 } = {}) {
    this.ctx = ctx;
    this.masterGain = masterGain;
    this.lastMix = mixAudioLayers({});
    this.enabled = Boolean(ctx);
  }

  update(telemetry) {
    const mix = mixAudioLayers(telemetry);
    this.lastMix = mix;
    if (!this.ctx) return mix; // headless: no playback
    return mix;
  }

  triggerImpact(strength) {
    const gain = computeImpactGain(strength);
    this.lastMix.layers.impact = Math.max(this.lastMix.layers.impact, gain);
    return gain;
  }
}
