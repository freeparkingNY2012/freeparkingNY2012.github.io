/**
 * Hardware/API capability detection and quality tier recommendation.
 * Requirements: SPEC §11 (Automated performance configuration), §14 (Performance tiers)
 * Pure DOM-free fallback safe for Node.js testing.
 */

export function detectCapabilities(env = {}) {
  const hasWebGPU = Boolean(env.hasWebGPU);
  const hasWebGL2 = Boolean(env.hasWebGL2);
  const maxTextureSize = Number.isFinite(env.maxTextureSize) ? env.maxTextureSize : 0;
  const maxAnisotropy = Number.isFinite(env.maxAnisotropy) ? env.maxAnisotropy : 1;
  const hardwareConcurrency = Number.isFinite(env.hardwareConcurrency) ? env.hardwareConcurrency : 2;
  const deviceMemoryGb = Number.isFinite(env.deviceMemoryGb) ? env.deviceMemoryGb : 4;

  let recommendedTier = 'low';
  if (hasWebGL2 || hasWebGPU) {
    if (hardwareConcurrency >= 8 && deviceMemoryGb >= 8 && maxTextureSize >= 8192) {
      recommendedTier = 'ultra';
    } else if (hardwareConcurrency >= 4 && deviceMemoryGb >= 4 && maxTextureSize >= 4096) {
      recommendedTier = 'high';
    } else if (maxTextureSize >= 2048) {
      recommendedTier = 'medium';
    }
  }

  return {
    hasWebGPU,
    hasWebGL2,
    maxTextureSize,
    maxAnisotropy,
    hardwareConcurrency,
    deviceMemoryGb,
    recommendedTier,
    rendererBackend: hasWebGL2 ? 'webgl2' : 'unsupported',
  };
}

export function getQualityPresetConfig(tier = 'high') {
  switch (tier) {
    case 'ultra':
      return { tier: 'ultra', drawSegmentsAhead: 36, trafficCount: 24, dprCap: 2.0, fogScale: 0.85, shadows: true };
    case 'high':
      return { tier: 'high', drawSegmentsAhead: 28, trafficCount: 16, dprCap: 1.75, fogScale: 1.0, shadows: true };
    case 'medium':
      return { tier: 'medium', drawSegmentsAhead: 22, trafficCount: 12, dprCap: 1.25, fogScale: 1.15, shadows: true };
    default:
      return { tier: 'low', drawSegmentsAhead: 16, trafficCount: 8, dprCap: 1.0, fogScale: 1.35, shadows: false };
  }
}
