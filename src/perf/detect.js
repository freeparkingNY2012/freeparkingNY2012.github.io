// DRIVE AMERICA — perf/detect.js
// Capability and quality-setting detection (SPEC §7.1.1.1, issue #322).
// Detects browser, device, and rendering capabilities over a renderer probe
// and device hints, and collects candidate quality settings. DOM-free logic;
// the environment (WebGL2 context factory, navigator hints, pixel ratio) is
// injected so detection is testable and never throws — missing or broken
// probes degrade to safe defaults.
//
// Non-goal: no benchmark runs yet — detection only.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.perf = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Safe fallback capabilities when the environment is missing or broken.
  const FALLBACK_CAPS = {
    webgl2: false,
    maxTextureSize: 0,
    maxCubeMapSize: 0,
    maxRenderbufferSize: 0,
    maxViewport: [0, 0],
    deviceMemory: null,
    hardwareConcurrency: null,
    pixelRatio: 1,
    supported: false,
  };

  // Probe a WebGL2 context. env.getContext() may return a GL-like object with
  // MAX_TEXTURE_SIZE, MAX_CUBE_MAP_TEXTURE_SIZE, MAX_RENDERBUFFER_SIZE,
  // MAX_VIEWPORT_DIMS, or null. Never throws.
  function probeContext(env) {
    const out = Object.assign({}, FALLBACK_CAPS);
    if (!env || typeof env.getContext !== 'function') return out;
    let gl = null;
    try { gl = env.getContext(); } catch (e) { gl = null; }
    if (!gl) { out.webgl2 = false; return out; }
    out.webgl2 = true;
    out.supported = true;
    try { out.maxTextureSize = gl.MAX_TEXTURE_SIZE || 0; } catch (e) { out.maxTextureSize = 0; }
    try { out.maxCubeMapSize = gl.MAX_CUBE_MAP_TEXTURE_SIZE || 0; } catch (e) { out.maxCubeMapSize = 0; }
    try { out.maxRenderbufferSize = gl.MAX_RENDERBUFFER_SIZE || 0; } catch (e) { out.maxRenderbufferSize = 0; }
    try {
      const vp = gl.MAX_VIEWPORT_DIMS;
      out.maxViewport = Array.isArray(vp) ? [vp[0], vp[1]] : [0, 0];
    } catch (e) { out.maxViewport = [0, 0]; }
    return out;
  }

  // Merge device hints from env.navigator (deviceMemory, hardwareConcurrency)
  // and env.pixelRatio. Never throws.
  function mergeDeviceHints(env, caps) {
    const nav = (env && env.navigator) || {};
    try {
      if (nav.deviceMemory != null && Number.isFinite(nav.deviceMemory)) caps.deviceMemory = nav.deviceMemory;
    } catch (e) { /* ignore */ }
    try {
      if (nav.hardwareConcurrency != null && Number.isFinite(nav.hardwareConcurrency)) caps.hardwareConcurrency = nav.hardwareConcurrency;
    } catch (e) { /* ignore */ }
    try {
      const pr = (env && env.pixelRatio != null) ? env.pixelRatio : 1;
      caps.pixelRatio = Number.isFinite(pr) ? pr : 1;
    } catch (e) { caps.pixelRatio = 1; }
    return caps;
  }

  // Detect the full capability report for an environment. Never throws.
  function detectCapabilities(env) {
    try {
      const caps = probeContext(env);
      return mergeDeviceHints(env, caps);
    } catch (e) {
      return Object.assign({}, FALLBACK_CAPS);
    }
  }

  // Collect candidate quality settings derived from the capabilities. Returns
  // an array of tiers, filtered by what the device can support. Higher
  // capabilities yield more tiers.
  function collectQualitySettings(caps) {
    caps = caps || FALLBACK_CAPS;
    const tiers = [
      {
        name: 'high',
        shadows: 'high', drawDistance: 4, aa: 'msaa', resolutionScale: 1.0,
        requires: caps.webgl2 && caps.maxTextureSize >= 16384 && caps.maxRenderbufferSize >= 16384,
      },
      {
        name: 'medium',
        shadows: 'medium', drawDistance: 2, aa: 'fxaa', resolutionScale: 0.85,
        requires: caps.webgl2 && caps.maxTextureSize >= 8192,
      },
      {
        name: 'low',
        shadows: 'low', drawDistance: 1, aa: 'off', resolutionScale: 0.7,
        requires: caps.webgl2,
      },
    ];
    return tiers.filter((t) => t.requires);
  }

  // Run full detection: capabilities + candidate settings. Never throws.
  function detect(env) {
    const caps = detectCapabilities(env);
    return { capabilities: caps, settings: collectQualitySettings(caps) };
  }

  // Stateful detector that caches the report.
  function createDetector(options) {
    options = options || {};
    let report = null;
    function run() {
      report = detect(options.env);
      return report;
    }
    return {
      detect: run,
      getCapabilities: function () { return report ? report.capabilities : detectCapabilities(options.env); },
      getSettings: function () { return report ? report.settings : collectQualitySettings(detectCapabilities(options.env)); },
      get report() { return report; },
    };
  }

  return {
    FALLBACK_CAPS: FALLBACK_CAPS,
    detectCapabilities: detectCapabilities,
    collectQualitySettings: collectQualitySettings,
    detect: detect,
    createDetector: createDetector,
  };
});
