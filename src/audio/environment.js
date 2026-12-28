// DRIVE AMERICA — audio/environment.js
// Tire, road, wind, and impact audio (SPEC §6.4.3.1, issue #320).
// Synthesizes speed-linked tire/road noise, wind noise, impact/collision
// sounds, and weather audio driven by the weather state. DOM-free logic; Web
// Audio nodes are created through the audio core and degrade gracefully when
// audio is unavailable.
//
// Non-goal: no spatial audio processor yet — panning only.
//
// The level mappings (computeTireNoise, computeWind, computeImpact,
// computeWeatherAudio) are pure functions of their inputs so they are
// testable without Web Audio; createEnvironmentSound wires them to live noise
// nodes when a context is available.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.environment = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    maxSpeed: 60,          // m/s reference for speed-linked noise
    maxImpact: 30,         // m/s reference for impacts
    tireMaxGain: 0.4,
    windMaxGain: 0.3,
    impactMaxGain: 0.6,
    // surface roughness factors (noise increases with roughness)
    surfaceRoughness: { highway: 0.3, arterial: 0.5, local: 0.7, gravel: 0.9 },
    // weather wind factors
    weatherWind: { clear: 0.2, windy: 0.6, rain: 0.5, storm: 1.0 },
    // weather ambience gains (rain, wind ambience)
    weatherAmbience: { clear: { rain: 0, wind: 0.1 }, windy: { rain: 0, wind: 0.4 }, rain: { rain: 0.4, wind: 0.2 }, storm: { rain: 0.6, wind: 0.5 } },
  };

  function clamp(v, lo, hi) {
    v = Number(v);
    if (!Number.isFinite(v)) v = 0;
    return v < lo ? lo : v > hi ? hi : v;
  }

  function roughnessOf(surface, config) {
    const r = (config && config.surfaceRoughness) || DEFAULTS.surfaceRoughness;
    return r[surface] != null ? r[surface] : 0.5;
  }
  function windFactorOf(weather, config) {
    const w = (config && config.weatherWind) || DEFAULTS.weatherWind;
    return w[weather] != null ? w[weather] : 0.2;
  }

  // Tire/road noise: gain follows speed and surface roughness.
  function computeTireNoise(speed, surface, config) {
    const c = Object.assign({}, DEFAULTS, config || {});
    const sp = clamp(speed, 0, c.maxSpeed) / c.maxSpeed;
    const rough = roughnessOf(surface, c);
    const gain = sp * rough * c.tireMaxGain;
    const filterFreq = 600 + sp * 1800; // brighter with speed
    return { gain: gain, filterFreq: filterFreq };
  }

  // Wind noise: gain follows vehicle speed and the weather's wind factor.
  function computeWind(speed, weather, config) {
    const c = Object.assign({}, DEFAULTS, config || {});
    const sp = clamp(speed, 0, c.maxSpeed) / c.maxSpeed;
    const wf = windFactorOf(weather, c);
    const gain = (sp * 0.3 + wf * 0.7) * c.windMaxGain;
    const filterFreq = 300 + wf * 1500;
    return { gain: gain, filterFreq: filterFreq };
  }

  // Impact/collision sound: gain and pitch follow impact speed.
  function computeImpact(impactSpeed, config) {
    const c = Object.assign({}, DEFAULTS, config || {});
    const s = clamp(impactSpeed, 0, c.maxImpact) / c.maxImpact;
    const gain = s * c.impactMaxGain;
    const pitch = 80 + s * 220; // lower thud at low speed, sharper at high
    return { gain: gain, pitch: pitch };
  }

  // Weather ambience levels driven by the weather state.
  function computeWeatherAudio(weather, config) {
    const c = Object.assign({}, DEFAULTS, config || {});
    const amb = c.weatherAmbience[weather] || c.weatherAmbience.clear;
    return { rain: amb.rain, wind: amb.wind, weather: weather };
  }

  // Resolve the full environment level set for a state.
  function computeLevels(state, config) {
    state = state || {};
    const c = Object.assign({}, DEFAULTS, config || {});
    const speed = state.speed || 0;
    const surface = state.surface || 'arterial';
    const weather = state.weather || 'clear';
    const tire = computeTireNoise(speed, surface, c);
    const wind = computeWind(speed, weather, c);
    const weatherAud = computeWeatherAudio(weather, c);
    // impacts: sum of individual impact gains (capped)
    let impactGain = 0, impactPitch = 80;
    const impacts = state.impacts || [];
    for (const imp of impacts) {
      const r = computeImpact(imp.speed != null ? imp.speed : 0, c);
      impactGain += r.gain;
      if (r.gain > 0) impactPitch = r.pitch;
    }
    impactGain = clamp(impactGain, 0, 1);
    return {
      tire: tire,
      wind: wind,
      weather: weatherAud,
      impact: { gain: impactGain, pitch: impactPitch },
    };
  }

  // Create a stateful environment sound bound to an audio core. update()
  // computes levels and (when audio is available) drives noise nodes.
  function createEnvironmentSound(audioCore, config) {
    const c = Object.assign({}, DEFAULTS, config || {});
    let ctx = null;
    let tireNode = null, windNode = null, impactNode = null;
    let started = false;
    let lastLevels = computeLevels({}, c);

    function start() {
      if (!audioCore || !audioCore.available() || !audioCore.started) return false;
      ctx = audioCore.context;
      if (!ctx) return false;
      try {
        tireNode = ctx.createGain(); tireNode.gain.value = 0;
        windNode = ctx.createGain(); windNode.gain.value = 0;
        impactNode = ctx.createGain(); impactNode.gain.value = 0;
        tireNode.connect(ctx.destination);
        windNode.connect(ctx.destination);
        impactNode.connect(ctx.destination);
        started = true;
        return true;
      } catch (e) {
        ctx = null; tireNode = windNode = impactNode = null; started = false;
        return false;
      }
    }

    function update(state) {
      const levels = computeLevels(state, c);
      lastLevels = levels;
      if (!started || !ctx) return levels;
      try {
        tireNode.gain.value = levels.tire.gain;
        windNode.gain.value = levels.wind.gain;
        impactNode.gain.value = levels.impact.gain;
      } catch (e) { /* graceful */ }
      return levels;
    }

    function stop() {
      if (!started || !ctx) return;
      try {
        if (tireNode) tireNode.gain.value = 0;
        if (windNode) windNode.gain.value = 0;
        if (impactNode) impactNode.gain.value = 0;
      } catch (e) { /* ignore */ }
      started = false;
    }

    return {
      start: start,
      update: update,
      stop: stop,
      getLevels: function () { return lastLevels; },
      get started() { return started; },
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    computeTireNoise: computeTireNoise,
    computeWind: computeWind,
    computeImpact: computeImpact,
    computeWeatherAudio: computeWeatherAudio,
    computeLevels: computeLevels,
    createEnvironmentSound: createEnvironmentSound,
  };
});
