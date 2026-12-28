// DRIVE AMERICA — render/sun.js
// Sun lighting and shadows (SPEC §3.7 lighting, issue #273). Computes a deterministic
// sun direction, color, and intensity from a time-of-day parameter (0..1 day cycle),
// and provides shadow-map coordinate transforms. The sun direction is a pure function
// of time, so lighting is consistent and testable. Shadows are rendered from the
// sun's view into a depth texture and sampled in the shader.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.sun = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULTS = {
    // time of day 0..1: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
    timeOfDay: 0.5,
    latitude: 0.5,     // 0 = equator, 1 = pole (affects sun elevation)
    dayColor: [1.0, 0.97, 0.9],
    nightColor: [0.12, 0.14, 0.22],
    dawnColor: [1.0, 0.6, 0.35],
  };

  // Compute the sun direction (unit vector) for a given time of day.
  // 0.5 = noon (directly overhead), 0.25/0.75 = sunrise/sunset (horizon),
  // midnight = below horizon (zero elevation).
  function sunDirection(timeOfDay, options) {
    options = options || {};
    const p = Object.assign({}, DEFAULTS, options);
    const t = timeOfDay;
    // phi: 0 at sunrise, pi/2 at noon, pi at sunset.
    const phi = (t - 0.25) * Math.PI * 2;
    const y = Math.sin(phi);              // elevation (1 at noon)
    const radius = Math.abs(Math.cos(phi)); // horizontal magnitude (0 at noon)
    const azimuth = phi;                  // sweeps across the sky
    let x = radius * Math.cos(azimuth);
    let z = radius * Math.sin(azimuth);
    let yy = y;
    if (yy < 0) yy = 0; // below horizon: no elevation
    const len = Math.hypot(x, yy, z) || 1;
    return [x / len, yy / len, z / len];
  }

  // Compute the sun color and intensity for a time of day.
  // Mixes night -> dawn -> day -> sunset colors based on sun elevation.
  function sunColor(timeOfDay, options) {
    options = options || {};
    const p = Object.assign({}, DEFAULTS, options);
    const dir = sunDirection(timeOfDay, p);
    const elevation = dir[1]; // 0..1
    let intensity, color;
    if (elevation <= 0) {
      intensity = 0.15;
      color = p.nightColor;
    } else if (elevation < 0.3) {
      // dawn/dusk band
      const k = elevation / 0.3;
      intensity = 0.4 + k * 0.6;
      color = [
        p.dawnColor[0] * (1 - k) + p.dayColor[0] * k,
        p.dawnColor[1] * (1 - k) + p.dayColor[1] * k,
        p.dawnColor[2] * (1 - k) + p.dayColor[2] * k,
      ];
    } else {
      intensity = 1.0;
      color = p.dayColor;
    }
    return { color: color, intensity: intensity, elevation: elevation };
  }

  // Build a sun view matrix (look from a position toward the sun direction) for the
  // shadow map. Returns a mat4 (column-major, 16 floats). Position is the light origin.
  function shadowViewMatrix(sunPos, target, up) {
    return DA.camera.lookAt ? DA.camera.lookAt(sunPos, target, up) : identity4();
  }

  function identity4() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }

  // Compute shadow orthographic projection bounds centered on a focus point.
  // Returns { minX, maxX, minZ, maxZ, near, far } for the shadow camera.
  function shadowOrtho(focusX, focusZ, radius, near, far) {
    return {
      minX: focusX - radius, maxX: focusX + radius,
      minZ: focusZ - radius, maxZ: focusZ + radius,
      near: near != null ? near : 1, far: far != null ? far : 400,
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    sunDirection: sunDirection,
    sunColor: sunColor,
    shadowViewMatrix: shadowViewMatrix,
    shadowOrtho: shadowOrtho,
    identity4: identity4,
  };
});
