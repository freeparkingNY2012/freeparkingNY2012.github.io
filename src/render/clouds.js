// Drive America — cloud rendering and animation (task 3.2.2.1).
// Layered cloud rendering: a seeded coverage field drives cloud density;
// the field animates with wind. Coverage scales with the weather state.
// Pure math + shader sources; DOM-free.
DA.renderClouds = (function () {
  "use strict";

  const CLOUD_VERT = `
    attribute vec3 aPosition;
    uniform mat4 uViewProjection;
    varying vec2 vWorld;
    void main() {
      vWorld = aPosition.xz;
      gl_Position = uViewProjection * vec4(aPosition, 1.0);
    }`;

  const CLOUD_FRAG = `
    precision highp float;
    varying vec2 vWorld;
    uniform float uTime;
    uniform vec2 uWind;       // wind direction * speed
    uniform float uCoverage;  // 0..1 fraction of sky covered
    uniform float uSeed;

    // Deterministic hash for cloud cells.
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453123);
    }

    // Value noise over grid cells with smooth interpolation.
    float cloudNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      // Animated sampling coordinates: cloud field drifts with the wind.
      vec2 uv = vWorld * 0.002 + uTime * uWind * 0.0004;
      float n = cloudNoise(uv);
      n += cloudNoise(uv * 2.0) * 0.5;
      n += cloudNoise(uv * 4.0) * 0.25;
      n = clamp(n, 0.0, 1.0);
      // Coverage threshold scales inversely with the requested coverage.
      float threshold = 1.0 - uCoverage;
      float alpha = smoothstep(threshold, threshold + 0.35, n) * uCoverage;
      vec3 col = mix(vec3(0.75, 0.78, 0.82), vec3(0.95, 0.95, 0.98), n);
      gl_FragColor = vec4(col, alpha);
    }`;

  // Deterministic seeded coverage for a weather state.
  // clear: sparse wisps; rain/fog/snow: heavy overcast.
  function coverageForWeather(weatherState, rng) {
    switch (weatherState) {
      case "rain": return 0.9;
      case "snow": return 0.85;
      case "fog": return 0.95;
      default: return 0.25 + (rng ? rng.nextFloat() * 0.2 : 0.1);
    }
  }

  // Deterministic cloud seed derived from the world seed.
  function seedFrom(seed) {
    return ((seed >>> 0) * 2654435761) % 100000 / 100000;
  }

  class Clouds {
    constructor(seed, weather) {
      this.seed = (seed >>> 0) || 1;
      this.weather = weather || null;
      this.time = 0;
      this.wind = { speed: 0, direction: 0 };
      this.coverage = 0.25;
      this._cloudSeed = seedFrom(this.seed);
      if (this.weather) {
        this.syncWeather();
      }
    }

    syncWeather() {
      if (!this.weather) return;
      const state = this.weather.state;
      this.coverage = coverageForWeather(state, DA.rng.stream(this.seed, "clouds"));
      this.wind = { speed: this.weather.wind.speed, direction: this.weather.wind.direction };
    }

    update(elapsedSeconds, weatherState) {
      this.time += elapsedSeconds;
      if (weatherState !== undefined && weatherState !== null) {
        this.coverage = coverageForWeather(weatherState, DA.rng.stream(this.seed, "clouds"));
      } else if (this.weather) {
        this.syncWeather();
      }
    }

    params() {
      return {
        time: this.time,
        wind: [Math.cos(this.wind.direction) * this.wind.speed, Math.sin(this.wind.direction) * this.wind.speed],
        coverage: this.coverage,
        seed: this._cloudSeed,
        vertexShader: CLOUD_VERT,
        fragmentShader: CLOUD_FRAG,
      };
    }
  }

  function create(seed, weather) {
    return new Clouds(seed, weather);
  }

  return { Clouds, create, coverageForWeather, seedFrom, CLOUD_VERT, CLOUD_FRAG };
})();
