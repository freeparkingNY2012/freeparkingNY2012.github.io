// Drive America — environment audio (task 6.4.3.1).
// Speed-linked tire/road noise, wind noise, impact/collision sounds,
// and weather audio driven by the weather state. Panning is stereo
// only — no spatial audio processor. The Web Audio graph is driven by
// an injected AudioContext (from the audio core, task 6.4.1.1).
DA.audio_environment = (function () {
  "use strict";

  // Relative surface roughness by road class (drives noise levels).
  const SURFACE_ROUGHNESS = {
    highway: 0.4,
    arterial: 0.6,
    local: 0.8,
    rough: 1.0,
  };

  // Relative wind strength by weather state.
  const WEATHER_WIND = {
    clear: 0.2,
    fog: 0.3,
    rain: 0.6,
    snow: 0.5,
    storm: 1.0,
  };

  // Precipitation level by weather state (0..1).
  const WEATHER_PRECIPITATION = {
    clear: 0,
    fog: 0,
    rain: 0.8,
    snow: 0.7,
    storm: 1.0,
  };

  const DEFAULTS = {
    maxSpeed: 100,          // speed (m/s) for full noise level
    masterTireGain: 0.5,
    masterWindGain: 0.4,
    masterImpactGain: 0.8,
    masterWeatherGain: 0.3,
    tireFilterBase: 800,    // lowpass base (Hz)
    tireFilterRange: 2400,  // lowpass sweep at full speed
    impactDecay: 0.2,       // impact gain decay time (s)
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function roughnessFor(surface, params) {
    const p = params || DEFAULTS;
    if (SURFACE_ROUGHNESS[surface] !== undefined) return SURFACE_ROUGHNESS[surface];
    return p.defaultRoughness !== undefined ? p.defaultRoughness : 0.6;
  }

  // Compute the environment audio levels for one state. Pure math —
  // no Web Audio — so it is unit-testable and cross-checkable.
  // telemetry: { speed, surface, weather }
  // weather: { name } or null
  function computeEnvironmentParams(telemetry, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const speed = clamp(Number(telemetry && telemetry.speed) || 0, 0, p.maxSpeed);
    const speedFrac = speed / p.maxSpeed;
    const surface = telemetry && telemetry.surface ? telemetry.surface : "local";
    const roughness = roughnessFor(surface, p);
    const rawWeather = (telemetry && telemetry.weather && telemetry.weather.name) || "clear";
    const weatherName = (typeof rawWeather === "string" && WEATHER_WIND[rawWeather] !== undefined)
      ? rawWeather : "clear";

    // Tire noise follows speed and surface roughness.
    const tireGain = p.masterTireGain * speedFrac * roughness;
    const roadGain = p.masterTireGain * speedFrac * roughness * 0.5;
    // Tire noise brightens with speed (filter sweep).
    const tireFilter = p.tireFilterBase + speedFrac * p.tireFilterRange;
    // Wind follows the weather state.
    const windStrength = WEATHER_WIND[weatherName] !== undefined ? WEATHER_WIND[weatherName] : 0.2;
    const windGain = p.masterWindGain * windStrength * (0.4 + 0.6 * speedFrac);
    // Precipitation adds weather audio.
    const precipitation = WEATHER_PRECIPITATION[weatherName] !== undefined
      ? WEATHER_PRECIPITATION[weatherName] : 0;
    const weatherGain = p.masterWeatherGain * precipitation;

    return {
      speed,
      surface,
      weather: weatherName,
      tireGain,
      roadGain,
      tireFilter,
      windGain,
      weatherGain,
      active: tireGain > 0 || windGain > 0 || weatherGain > 0,
    };
  }

  // Create the environment sound. opts: { context, params }
  function createEnvironmentSound(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const context = (opts && opts.context) || null;

    const state = {
      running: false,
      lastParams: computeEnvironmentParams({}, p),
      graph: null,   // { tire, road, wind, weather, gain }
      impactTimers: [],
    };

    function makeNoiseSource() {
      const c = context;
      const source = c.createBufferSource();
      source.buffer = c.createBuffer ? c.createBuffer(1, 2048, 44100) : null;
      source.loop = true;
      return source;
    }

    function buildGraph() {
      const c = context;
      const tire = makeNoiseSource();
      const tireFilter = c.createBiquadFilter();
      tireFilter.type = "lowpass";
      tireFilter.frequency.value = state.lastParams.tireFilter;
      const tireGain = c.createGain();
      const road = makeNoiseSource();
      const roadGain = c.createGain();
      const wind = makeNoiseSource();
      const windFilter = c.createBiquadFilter();
      windFilter.type = "bandpass";
      const windGain = c.createGain();
      const weather = makeNoiseSource();
      const weatherGain = c.createGain();
      const master = c.createGain();

      const connect = (node, next) => {
        if (typeof node.connect === "function") node.connect(next);
      };
      connect(tire, tireFilter); connect(tireFilter, tireGain); connect(tireGain, master);
      connect(road, roadGain); connect(roadGain, master);
      connect(wind, windFilter); connect(windFilter, windGain); connect(windGain, master);
      connect(weather, weatherGain); connect(weatherGain, master);
      connect(master, c.destination);

      for (const src of [tire, road, wind, weather]) {
        if (typeof src.start === "function") src.start();
      }
      state.graph = { tire, road, wind, weather, tireFilter, windFilter, tireGain, roadGain, windGain, weatherGain, master };
    }

    function start() {
      if (!context || state.running) return false;
      if (!state.graph) buildGraph();
      state.running = true;
      return true;
    }

    // Update levels from telemetry: { speed, surface, weather }
    function update(telemetry) {
      const sp = computeEnvironmentParams(telemetry, p);
      state.lastParams = sp;
      if (!state.running || !state.graph) return sp;
      const g = state.graph;
      if (g.tireGain.gain) g.tireGain.gain.value = sp.tireGain;
      if (g.roadGain.gain) g.roadGain.gain.value = sp.roadGain;
      if (g.windGain.gain) g.windGain.gain.value = sp.windGain;
      if (g.weatherGain.gain) g.weatherGain.gain.value = sp.weatherGain;
      if (g.tireFilter && g.tireFilter.frequency) g.tireFilter.frequency.value = sp.tireFilter;
      return sp;
    }

    // Trigger an impact/collision response. intensity: 0..1.
    // The response spikes the master gain and decays cleanly.
    function impact(intensity) {
      const level = clamp(Number(intensity) || 0, 0, 1);
      if (!state.running || !state.graph) {
        return { ok: false, reason: "not-running" };
      }
      const g = state.graph;
      const peak = p.masterImpactGain * level;
      if (g.master.gain) {
        g.master.gain.value = 1 + peak;
      }
      const timer = setTimeout(() => {
        if (g.master.gain) g.master.gain.value = 1;
      }, p.impactDecay * 1000);
      if (timer.unref) timer.unref();
      state.impactTimers.push(timer);
      return { ok: true, reason: null, peak };
    }

    function stop() {
      if (!state.running) return false;
      state.running = false;
      const g = state.graph;
      if (g) {
        if (g.tireGain.gain) g.tireGain.gain.value = 0;
        if (g.roadGain.gain) g.roadGain.gain.value = 0;
        if (g.windGain.gain) g.windGain.gain.value = 0;
        if (g.weatherGain.gain) g.weatherGain.gain.value = 0;
      }
      return true;
    }

    function clearImpacts() {
      for (const timer of state.impactTimers) clearTimeout(timer);
      state.impactTimers = [];
    }

    // Release all timers and tear the graph down.
    function destroy() {
      clearImpacts();
      state.running = false;
      state.graph = null;
    }

    function params() {
      return state.lastParams;
    }

    return {
      state,
      start,
      update,
      impact,
      stop,
      destroy,
      params,
      compute: (telemetry) => computeEnvironmentParams(telemetry, p),
    };
  }

  return {
    SURFACE_ROUGHNESS,
    WEATHER_WIND,
    WEATHER_PRECIPITATION,
    DEFAULTS,
    computeEnvironmentParams,
    createEnvironmentSound,
  };
})();
