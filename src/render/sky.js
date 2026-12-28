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
  function palette(timeSeconds) {
    const t = (timeSeconds % 86400) / 86400;
    let sun = [1.0, 0.95, 0.85];
    let zenith = [0.30, 0.50, 0.85];
    let horizon = [0.75, 0.82, 0.90];
    if (t < 0.22 || t > 0.78) {
      // Night.
      sun = [0.35, 0.38, 0.55];
      zenith = [0.03, 0.04, 0.09];
      horizon = [0.10, 0.12, 0.18];
    } else if (t < 0.30 || t > 0.70) {
      // Dawn / dusk.
      sun = [1.0, 0.45, 0.2];
      zenith = [0.25, 0.35, 0.60];
      horizon = [0.9, 0.5, 0.35];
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
