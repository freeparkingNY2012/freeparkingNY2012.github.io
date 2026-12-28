// DRIVE AMERICA — tests/detect.test.mjs
// Capability and quality-setting detection (SPEC §7.1.1.1, issue #322).
import { DA } from './_setup.mjs';

const D = DA.perf;

// A mock WebGL2 context with queryable limits.
function mockGL(maxTexture, maxCube, maxRB, vp) {
  return {
    MAX_TEXTURE_SIZE: maxTexture,
    MAX_CUBE_MAP_TEXTURE_SIZE: maxCube,
    MAX_RENDERBUFFER_SIZE: maxRB,
    MAX_VIEWPORT_DIMS: vp,
  };
}

function envWith(gl, nav, pixelRatio) {
  return {
    getContext: () => gl,
    navigator: nav || {},
    pixelRatio: pixelRatio != null ? pixelRatio : 1,
  };
}

export const tests = [
  ['Detect: capabilities are reported accurately from a WebGL2 context', () => {
    const gl = mockGL(16384, 16384, 16384, [16384, 16384]);
    const caps = D.detectCapabilities(envWith(gl, { deviceMemory: 8, hardwareConcurrency: 8 }, 2));
    if (caps.webgl2 !== true) throw new Error('webgl2 should be detected');
    if (caps.maxTextureSize !== 16384) throw new Error('maxTextureSize wrong: ' + caps.maxTextureSize);
    if (caps.maxCubeMapSize !== 16384) throw new Error('maxCubeMapSize wrong');
    if (caps.maxRenderbufferSize !== 16384) throw new Error('maxRenderbufferSize wrong');
    if (caps.maxViewport[0] !== 16384 || caps.maxViewport[1] !== 16384) throw new Error('maxViewport wrong');
    if (caps.deviceMemory !== 8) throw new Error('deviceMemory not read: ' + caps.deviceMemory);
    if (caps.hardwareConcurrency !== 8) throw new Error('hardwareConcurrency not read');
    if (caps.pixelRatio !== 2) throw new Error('pixelRatio not read: ' + caps.pixelRatio);
  }],
  ['Detect: missing WebGL2 context reports fallback capabilities', () => {
    const caps = D.detectCapabilities(envWith(null));
    if (caps.webgl2 !== false) throw new Error('webgl2 should be false without a context');
    if (caps.supported !== false) throw new Error('should report unsupported');
    if (caps.maxTextureSize !== 0) throw new Error('maxTextureSize should be 0');
  }],
  ['Detect: device hints are read from navigator', () => {
    const caps = D.detectCapabilities(envWith(null, { deviceMemory: 4, hardwareConcurrency: 4 }, 1.5));
    if (caps.deviceMemory !== 4) throw new Error('deviceMemory wrong: ' + caps.deviceMemory);
    if (caps.hardwareConcurrency !== 4) throw new Error('hardwareConcurrency wrong');
    if (caps.pixelRatio !== 1.5) throw new Error('pixelRatio wrong: ' + caps.pixelRatio);
  }],
  ['Detect: candidate settings enumerate correctly for high-end hardware', () => {
    const gl = mockGL(16384, 16384, 16384, [16384, 16384]);
    const caps = D.detectCapabilities(envWith(gl));
    const tiers = D.collectQualitySettings(caps);
    const names = tiers.map((t) => t.name);
    if (names.join(',') !== 'high,medium,low') throw new Error('high-end should offer all tiers: ' + names.join(','));
  }],
  ['Detect: candidate settings scale down with weaker hardware', () => {
    // mid-range: texture 8192 -> high unavailable, medium+low available
    const mid = D.collectQualitySettings(D.detectCapabilities(envWith(mockGL(8192, 8192, 8192, [8192, 8192]))));
    if (mid.length !== 2 || mid[0].name !== 'medium') throw new Error('mid-range tiers wrong: ' + mid.map((t) => t.name).join(','));
    // webgl2 only, tiny limits -> low only
    const low = D.collectQualitySettings(D.detectCapabilities(envWith(mockGL(2048, 2048, 2048, [2048, 2048]))));
    if (low.length !== 1 || low[0].name !== 'low') throw new Error('low tiers wrong: ' + low.map((t) => t.name).join(','));
    // no webgl2 -> no tiers
    const none = D.collectQualitySettings(D.detectCapabilities(envWith(null)));
    if (none.length !== 0) throw new Error('no webgl2 should offer no tiers');
  }],
  ['Detect: detect() combines capabilities and settings', () => {
    const gl = mockGL(16384, 16384, 16384, [16384, 16384]);
    const report = D.detect(envWith(gl, { deviceMemory: 8 }, 2));
    if (!report.capabilities || !report.settings) throw new Error('report should have capabilities and settings');
    if (report.capabilities.webgl2 !== true) throw new Error('capabilities missing');
    if (report.settings.length !== 3) throw new Error('settings should match capabilities');
  }],
  ['Detect: detection never throws on broken or missing environments', () => {
    const cases = [
      null,
      {},
      { getContext: null },
      { getContext: () => { throw new Error('boom'); } },
      { getContext: () => null, navigator: { deviceMemory: 'bad', hardwareConcurrency: null } },
      { getContext: () => mockGL(undefined, undefined, undefined, undefined), pixelRatio: NaN },
    ];
    for (const env of cases) {
      let caps, report;
      try { caps = D.detectCapabilities(env); } catch (e) { throw new Error('detectCapabilities threw on ' + JSON.stringify(env)); }
      try { report = D.detect(env); } catch (e) { throw new Error('detect threw on ' + JSON.stringify(env)); }
      if (!caps || typeof caps.webgl2 !== 'boolean') throw new Error('caps should always be a valid report');
      if (!Array.isArray(report.settings)) throw new Error('settings should always be an array');
    }
  }],
  ['Detect: a context that returns no limits degrades to zeroed values', () => {
    const caps = D.detectCapabilities({ getContext: () => ({}) });
    if (caps.webgl2 !== true) throw new Error('empty context should still count as webgl2');
    if (caps.maxTextureSize !== 0) throw new Error('missing limit should be 0');
  }],
  ['Detect: createDetector caches the report', () => {
    const gl = mockGL(16384, 16384, 16384, [16384, 16384]);
    const detector = D.createDetector({ env: envWith(gl) });
    const r1 = detector.detect();
    if (!detector.report) throw new Error('report should be cached after detect()');
    if (detector.getCapabilities().webgl2 !== true) throw new Error('cached capabilities wrong');
    if (detector.getSettings().length !== 3) throw new Error('cached settings wrong');
    // getSettings before detect() still works (computes on demand)
    const detector2 = D.createDetector({ env: envWith(null) });
    if (detector2.getSettings().length !== 0) throw new Error('on-demand settings should reflect no webgl2');
  }],
];
