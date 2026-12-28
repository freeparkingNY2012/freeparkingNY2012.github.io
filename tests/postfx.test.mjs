// DRIVE AMERICA — tests/postfx.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['PostFX: Reinhard tonemapping maps high values down', () => {
    const v = DA.postfx.reinhard(10);
    if (v > 1 || v < 0.9) throw new Error('reinhard wrong: ' + v);
    if (!(DA.postfx.reinhard(0) === 0)) throw new Error('reinhard(0) should be 0');
  }],
  ['PostFX: ACES tonemapping stays in [0, 1]', () => {
    for (const c of [0, 0.5, 1, 2, 5, 10]) {
      const v = DA.postfx.aces(c);
      if (v < 0 || v > 1) throw new Error('aces out of range: ' + v);
    }
  }],
  ['PostFX: tonemap with exposure scales input', () => {
    const low = DA.postfx.tonemap([0.5, 0.5, 0.5], 'reinhard', 1);
    const high = DA.postfx.tonemap([0.5, 0.5, 0.5], 'reinhard', 4);
    if (!(high[0] > low[0])) throw new Error('exposure did not brighten: ' + low[0] + ' vs ' + high[0]);
  }],
  ['PostFX: tonemap none passes through', () => {
    const c = DA.postfx.tonemap([0.3, 0.6, 0.9], 'none', 1);
    if (Math.abs(c[0] - 0.3) > 1e-6 || Math.abs(c[2] - 0.9) > 1e-6) throw new Error('none should pass through');
  }],
  ['PostFX: color grade brightness scales', () => {
    const dark = DA.postfx.colorGrade([0.5, 0.5, 0.5], { brightness: 0.5 });
    const bright = DA.postfx.colorGrade([0.5, 0.5, 0.5], { brightness: 1.5 });
    if (!(bright[0] > 0.5 && dark[0] < 0.5)) throw new Error('brightness grade wrong');
  }],
  ['PostFX: color grade saturation affects colorfulness', () => {
    const saturated = DA.postfx.colorGrade([0.8, 0.4, 0.4], { saturation: 2 });
    const desaturated = DA.postfx.colorGrade([0.8, 0.4, 0.4], { saturation: 0 });
    const luma = 0.299 * 0.8 + 0.587 * 0.4 + 0.114 * 0.4;
    if (!(Math.abs(desaturated[0] - luma) < Math.abs(saturated[0] - luma)))
      throw new Error('saturation did not affect colorfulness');
  }],
  ['PostFX: hue rotation is deterministic and bounded', () => {
    const a = DA.postfx.rotateHue(0.8, 0.2, 0.2, Math.PI / 3);
    const b = DA.postfx.rotateHue(0.8, 0.2, 0.2, Math.PI / 3);
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) throw new Error('hue rotation not deterministic');
    const id = DA.postfx.rotateHue(0.3, 0.5, 0.7, 0);
    if (Math.abs(id[0] - 0.3) > 0.002 || Math.abs(id[2] - 0.7) > 0.002) throw new Error('zero hue should be identity');
  }],
  ['PostFX: vignette darkens edges, none at center', () => {
    if (!(DA.postfx.vignette(0, 0.5) === 1)) throw new Error('center should be 1');
    if (!(DA.postfx.vignette(1, 0.5) < 1)) throw new Error('edge should darken');
    if (!(DA.postfx.vignette(0.5, 0) === 1)) throw new Error('strength 0 should be identity');
  }],
  ['PostFX: AA offsets cover the grid and are deterministic', () => {
    const a = DA.postfx.aaOffsets(4);
    const b = DA.postfx.aaOffsets(4);
    if (a.length !== 4) throw new Error('wrong sample count: ' + a.length);
    for (let i = 0; i < a.length; i++) {
      if (a[i][0] !== b[i][0] || a[i][1] !== b[i][1]) throw new Error('AA not deterministic');
      if (a[i][0] < -1 || a[i][0] > 1 || a[i][1] < -1 || a[i][1] > 1) throw new Error('AA offset out of NDC');
    }
    const zero = DA.postfx.aaOffsets(0);
    if (zero.length !== 1 || zero[0][0] !== 0) throw new Error('0 samples should be center');
  }],
  ['PostFX: full pipeline stays in [0, 1]', () => {
    const out = DA.postfx.postProcess([2.0, 0.5, 1.5], { tonemap: 'aces', exposure: 1.2, vignette: 0.3, distNorm: 0.8 });
    for (const c of out) {
      if (c < 0 || c > 1) throw new Error('post-process out of range: ' + c);
    }
  }],
];
