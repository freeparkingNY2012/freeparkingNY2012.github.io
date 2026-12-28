// DRIVE AMERICA — tests/sun.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Sun: noon direction points high on +y', () => {
    const dir = DA.sun.sunDirection(0.5);
    if (!(dir[1] > 0.9)) throw new Error('noon sun should be high: ' + dir.join(','));
  }],
  ['Sun: sunrise/sunset direction is near horizon', () => {
    const rise = DA.sun.sunDirection(0.25);
    const set = DA.sun.sunDirection(0.75);
    if (!(Math.abs(rise[1]) < 0.3)) throw new Error('sunrise should be near horizon: ' + rise[1]);
    if (!(Math.abs(set[1]) < 0.3)) throw new Error('sunset should be near horizon: ' + set[1]);
  }],
  ['Sun: midnight direction is below horizon (zero elevation)', () => {
    const dir = DA.sun.sunDirection(0.0);
    if (!(dir[1] === 0)) throw new Error('midnight sun should have zero elevation: ' + dir[1]);
  }],
  ['Sun: direction is unit length', () => {
    for (let t = 0; t <= 1; t += 0.05) {
      const dir = DA.sun.sunDirection(t);
      const len = Math.hypot(dir[0], dir[1], dir[2]);
      if (Math.abs(len - 1) > 1e-6) throw new Error('direction not unit at t=' + t + ': ' + len);
    }
  }],
  ['Sun: noon is brightest, midnight is darkest', () => {
    const noon = DA.sun.sunColor(0.5);
    const midnight = DA.sun.sunColor(0.0);
    if (!(noon.intensity > midnight.intensity)) throw new Error('noon should be brighter');
    if (!(noon.intensity === 1.0)) throw new Error('noon intensity should be 1: ' + noon.intensity);
    if (!(midnight.intensity < 0.3)) throw new Error('midnight should be dark: ' + midnight.intensity);
  }],
  ['Sun: dawn has a warm color bias', () => {
    const dawn = DA.sun.sunColor(0.26);
    // warm dawn color: red channel >= green >= blue
    if (!(dawn.color[0] >= dawn.color[1] && dawn.color[1] >= dawn.color[2]))
      throw new Error('dawn color not warm-biased: ' + dawn.color.join(','));
  }],
  ['Sun: deterministic for the same time', () => {
    const a = DA.sun.sunDirection(0.37);
    const b = DA.sun.sunDirection(0.37);
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) throw new Error('direction not deterministic');
  }],
  ['Sun: shadow ortho bounds center on focus', () => {
    const o = DA.sun.shadowOrtho(100, 200, 150, 1, 400);
    if (!(Math.abs(o.minX + 50) < 1e-6)) throw new Error('minX wrong: ' + o.minX);
    if (!(Math.abs(o.maxX - 250) < 1e-6)) throw new Error('maxX wrong: ' + o.maxX);
    if (!(o.near === 1 && o.far === 400)) throw new Error('near/far wrong');
  }],
  ['Sun: shadow view matrix is a valid mat4', () => {
    const m = DA.sun.shadowViewMatrix([0, 100, 0], [0, 0, 0], [0, 0, 1]);
    if (m.length !== 16) throw new Error('matrix not 16 elements');
    if (!m.every((v) => Number.isFinite(v))) throw new Error('matrix has non-finite values');
  }],
];
