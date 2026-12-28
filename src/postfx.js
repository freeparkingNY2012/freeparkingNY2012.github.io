// Post-processing prototype helpers (task 5.5.2.1, issue #12).
// Pure module — no three.js, no DOM: mode sanitizing + pass planning and
// the custom vignette/grain shader definition. The composer wiring lives
// in src/main.js (fail-safe: any failure falls back to plain rendering).
// Modes: 'off' (plain renderer, the default), 'soft' (vignette+grain),
// 'full' (soft + FXAA). Honest limits: visual quality and FPS cost can
// only be measured in a real browser (#1/#6) — not claimed from here.

export const POSTFX_MODES = ['off', 'soft', 'full'];

export function sanitizePostFx(v) {
  return POSTFX_MODES.includes(v) ? v : 'off';
}

// Ordered pass names for a mode (the OutputPass is always present when
// any pass is, inserted by the composer wiring in main.js).
export function postFxPasses(mode) {
  const m = sanitizePostFx(mode);
  if (m === 'off') return [];
  if (m === 'soft') return ['vignette'];
  return ['fxaa', 'vignette'];
}

// Vignette + animated grain, applied in display space after OutputPass.
// Deliberately subtle: strength 0.42 edge darkening, grain ±0.035.
export const VIGNETTE_SHADER = {
  name: 'DriveAmericaVignette',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVig: { value: 0.42 },
    uGrain: { value: 0.035 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVig;
    uniform float uGrain;
    varying vec2 vUv;
    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      float vig = 1.0 - smoothstep(0.35, 0.85, dot(d, d) * 2.4);
      tex.rgb *= mix(1.0 - uVig, 1.0, vig);
      float g = hash21(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 61.7) - 0.5;
      tex.rgb += g * uGrain;
      gl_FragColor = tex;
    }
    `,
};
