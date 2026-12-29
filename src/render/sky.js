// Drive America — procedural sky, sun, and atmosphere (task 3.2.1.1).
// Pure math + shader sources. The shader computes the sky color from the
// view direction and the sun position, with horizon haze that fades
// consistently with distance. DOM-free.
DA.renderSky = (function () {
  "use strict";

  const SKY_VERT = `
    attribute vec3 aPosition;
    uniform mat4 uViewProjection;
    varying vec3 vDir;
    void main() {
      vDir = aPosition;
      gl_Position = uViewProjection * vec4(aPosition, 1.0);
    }`;

  const SKY_FRAG = `
    precision highp float;
    varying vec3 vDir;
    uniform vec3 uSunPos;
    uniform vec3 uSunColor;
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform float uTimeOfDay;   // 0..1
    uniform float uHaze;        // 0..1 atmosphere density factor

    void main() {
      vec3 dir = normalize(vDir);
      float h = dir.y;                       // -1..1
      // Vertical gradient between horizon and zenith.
      float t = clamp(h * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(uHorizon, uZenith, pow(t, 0.8));
      // Sun disc: angular distance from sun direction.
      vec3 sunDir = normalize(uSunPos);
      float cosAngle = clamp(dot(dir, sunDir), 0.0, 1.0);
      float disc = smoothstep(0.9993, 0.9996, cosAngle);   // sun disc
      float glow = pow(cosAngle, 256.0) * 0.8 + pow(cosAngle, 32.0) * 0.25;
      col += uSunColor * disc;
      col += uSunColor * glow * 0.5;
      // Atmospheric haze strengthens near the horizon and with distance.
      float horizonHaze = exp(-abs(h) * 6.0) * uHaze;
      col = mix(col, uHorizon, horizonHaze * 0.7);
      // Night fading of the sun contribution.
      col *= clamp(uTimeOfDay * 2.0, 0.25, 1.0) + 0.25;
      gl_FragColor = vec4(col, 1.0);
    }`;

  // Sun direction for a time of day (seconds), with a season angle.
  function sunDirection(timeSeconds, seasonPhase) {
    const t = (timeSeconds % 86400) / 86400;
    // Sun travels from east (-x) through zenith to west (+x).
    const angle = t * Math.PI * 2 - Math.PI / 2;
    const elev = Math.sin(angle) * 0.95;          // above/below horizon
    const horizontal = Math.cos(angle);
    const season = seasonPhase || 0;
    let dir = [
      Math.sin(horizontal * Math.PI + season),
      Math.max(-0.2, elev + 0.15),
      -Math.cos(horizontal * Math.PI + season),
    ];
    const m = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    return [dir[0] / m, dir[1] / m, dir[2] / m];
  }

  // Sky palette based on time of day. Returns { sun, zenith, horizon }.
  // The key frames are sampled from real clear-sky gradients and blended with
  // smoothstep ramps, so the palette never snaps at an hour boundary and the
  // ground is never lit by a pure-black ambient.
  const NIGHT = { sun: [0.16, 0.19, 0.30], zenith: [0.020, 0.028, 0.055], horizon: [0.070, 0.085, 0.130] };
  const DAWN = { sun: [1.00, 0.52, 0.26], zenith: [0.160, 0.250, 0.450], horizon: [0.820, 0.520, 0.400] };
  const MORNING = { sun: [1.00, 0.92, 0.80], zenith: [0.240, 0.440, 0.780], horizon: [0.700, 0.790, 0.880] };
  const NOON = { sun: [1.00, 0.98, 0.93], zenith: [0.220, 0.430, 0.820], horizon: [0.740, 0.830, 0.920] };
  const AFTERNOON = { sun: [1.00, 0.90, 0.74], zenith: [0.250, 0.440, 0.760], horizon: [0.780, 0.800, 0.820] };
  const DUSK = { sun: [1.00, 0.44, 0.22], zenith: [0.150, 0.220, 0.420], horizon: [0.800, 0.460, 0.340] };

  function mix3(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function smooth(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function palette(timeSeconds) {
    const t = (timeSeconds % 86400) / 86400;
    // Night -> dawn -> morning -> noon -> afternoon -> dusk -> night.
    let sun = NOON.sun, zenith = NOON.zenith, horizon = NOON.horizon;
    const stops = [
      [0.00, NIGHT], [0.20, NIGHT], [0.26, DAWN], [0.34, MORNING],
      [0.50, NOON], [0.66, AFTERNOON], [0.76, DUSK], [0.82, NIGHT], [1.00, NIGHT],
    ];
    for (let i = 1; i < stops.length; i++) {
      const t0 = stops[i - 1][0], t1 = stops[i][0];
      if (t >= t0 && t <= t1) {
        const k = smooth(t0, t1, t);
        sun = mix3(stops[i - 1][1].sun, stops[i][1].sun, k);
        zenith = mix3(stops[i - 1][1].zenith, stops[i][1].zenith, k);
        horizon = mix3(stops[i - 1][1].horizon, stops[i][1].horizon, k);
        break;
      }
    }
    return { sun, zenith, horizon };
  }

  class Sky {
    constructor(seed, weather) {
      this.seed = (seed >>> 0) || 1;
      this.weather = weather || null;
      this.timeOfDay = 8 * 3600;
      this.haze = 1.0;
      this.seasonPhase = 0;
    }

    update(timeSeconds, weatherState) {
      this.timeOfDay = timeSeconds;
      if (weatherState !== undefined && weatherState !== null) {
        this.haze = weatherState === "fog" ? 1.0 : 0.7;
      } else if (this.weather) {
        this.haze = this.weather.state === "fog" ? 1.0 : 0.7;
      }
    }

    params() {
      const sun = sunDirection(this.timeOfDay, this.seasonPhase);
      const pal = palette(this.timeOfDay);
      return {
        sunDir: sun,
        sunColor: pal.sun,
        zenith: pal.zenith,
        horizon: pal.horizon,
        timeOfDay: (this.timeOfDay % 86400) / 86400,
        haze: this.haze,
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
      };
    }
  }

  function create(seed, weather) {
    return new Sky(seed, weather);
  }

  return { Sky, create, sunDirection, palette, SKY_VERT, SKY_FRAG };
})();
