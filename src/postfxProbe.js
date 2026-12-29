// Post-processing capability probe (task 5.5.2.1 probe / issue #12).
// PROBE ONLY: this module decides, from injected capability flags, whether
// a future bloom/SMAA pass could run on this device. It renders nothing
// and changes no pixels — the measured post-chain prototype that would
// consume this decision is a later leaf, gated on a real browser.

function num(v, dflt = 0) { return Number.isFinite(v) ? v : dflt; }

// caps: { webgl2, floatRT, halfFloatRT, maxTextureSize, dpr, mobile }
// Returns { viable, tier: 'none'|'smaa-only'|'bloom', reasons: [...] }.
// Garbage input degrades to tier 'none' with reasons, never throws.
export function probePostFx(caps) {
  const c = caps && typeof caps === 'object' ? caps : {};
  const reasons = [];
  if (!c.webgl2) {
    return { viable: false, tier: 'none', reasons: ['WebGL2 unavailable (game requires it)'] };
  }
  const maxTex = num(c.maxTextureSize, 0);
  const dpr = Math.max(0.5, Math.min(4, num(c.dpr, 1) || 1));
  const mobile = c.mobile === true;
  const half = c.halfFloatRT === true;
  const full = c.floatRT === true;
  if (!(maxTex >= 2048)) {
    reasons.push(`max texture size ${maxTex || 'unknown'} < 2048: no fullscreen post targets`);
    return { viable: false, tier: 'none', reasons };
  }
  reasons.push(`webgl2 ok, maxTex ${maxTex}, dpr ${dpr.toFixed(2)}${mobile ? ', mobile-class' : ''}`);
  if (!half && !full) {
    reasons.push('no float/half-float render targets: LDR-only (SMAA-class pass possible, bloom not)');
    return { viable: true, tier: 'smaa-only', reasons };
  }
  if (mobile && dpr > 2) {
    reasons.push('mobile-class at dpr > 2: bloom fill cost too high, SMAA-class only');
    return { viable: true, tier: 'smaa-only', reasons };
  }
  reasons.push(`${full ? 'float32' : 'float16'} render targets available: bloom-capable`);
  return { viable: true, tier: 'bloom', reasons };
}

// One-line human summary for the debug panel / boot log.
export function summarizeCaps(caps) {
  const c = caps && typeof caps === 'object' ? caps : {};
  const yn = (b) => (b ? 'yes' : 'no');
  const maxTex = num(c.maxTextureSize, 0);
  const dpr = num(c.dpr, 0);
  return `webgl2 ${yn(!!c.webgl2)} · floatRT ${yn(!!c.floatRT)} · halfFloat ${yn(!!c.halfFloatRT)} · maxTex ${maxTex || '?'} · dpr ${dpr ? dpr.toFixed(2) : '?'}${c.mobile ? ' · mobile-class' : ''}`;
}
