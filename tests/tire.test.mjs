// DRIVE AMERICA — tests/tire.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Tire: grip curve peaks then shows progressive loss (saturation)', () => {
    const t = DA.tire.createTire();
    // At peak slip, force should be near maximum; beyond peak it should decrease.
    const p = t.params;
    const peak = p.slipRatioPeak;
    const atPeak = t.update(1 / 120, { slipRatio: peak, slipAngle: 0, normalLoad: 4000 }).Fx;
    const beyond = t.update(1 / 120, { slipRatio: p.slipRatioSaturate, slipAngle: 0, normalLoad: 4000 }).Fx;
    if (!(atPeak > 0)) throw new Error('no force at peak slip');
    if (!(beyond < atPeak)) throw new Error('force did not decrease beyond peak (no progressive loss)');
  }],
  ['Tire: force increases with normal load (load sensitivity)', () => {
    const t = DA.tire.createTire();
    const fLow = t.update(1 / 120, { slipRatio: 0.1, slipAngle: 0, normalLoad: 2000 }).Fx;
    const fHigh = t.update(1 / 120, { slipRatio: 0.1, slipAngle: 0, normalLoad: 8000 }).Fx;
    if (!(fHigh > fLow)) throw new Error('force did not increase with load');
  }],
  ['Tire: combined slip respects friction circle', () => {
    const t = DA.tire.createTire();
    // Large slip in both longitudinal and lateral: magnitude must not exceed mu*Fz.
    const Fz = 4000;
    const res = t.update(1 / 120, { slipRatio: 1, slipAngle: 1, normalLoad: Fz });
    const mu = t.params.muBase * Math.pow(Fz / t.params.refLoad, t.params.loadSensitivity) * 1.0;
    const mag = Math.hypot(res.Fx, res.Fy);
    if (!(mag <= mu * Fz + 1)) throw new Error('combined force exceeds friction circle: ' + mag + ' > ' + mu * Fz);
  }],
  ['Tire: temperature warms under slip and cools when idle', () => {
    const t = DA.tire.createTire();
    const t0 = t.state.temperature;
    for (let i = 0; i < 600; i++) t.update(1 / 120, { slipRatio: 0.3, slipAngle: 0, normalLoad: 4000 });
    const tWarm = t.state.temperature;
    if (!(tWarm > t0)) throw new Error('tire did not warm up under slip');
    for (let i = 0; i < 6000; i++) t.update(1 / 120, { slipRatio: 0, slipAngle: 0, normalLoad: 4000 });
    const tCool = t.state.temperature;
    if (!(tCool < tWarm)) throw new Error('tire did not cool when idle');
  }],
  ['Tire: overheating degrades grip', () => {
    const t = DA.tire.createTire();
    // Drive hard to overheat
    for (let i = 0; i < 3000; i++) t.update(1 / 120, { slipRatio: 1, slipAngle: 1, normalLoad: 4000 });
    if (t.state.temperature <= 1) throw new Error('tire did not reach overheat');
    const fOverheat = Math.hypot(t.state.Fx, t.state.Fy);
    // A fresh tire at same load should produce more force than overheated.
    const t2 = DA.tire.createTire();
    const fFresh = Math.hypot(t2.update(1 / 120, { slipRatio: 1, slipAngle: 1, normalLoad: 4000 }).Fx,
                              t2.update(1 / 120, { slipRatio: 1, slipAngle: 1, normalLoad: 4000 }).Fy);
    if (!(fFresh > fOverheat)) throw new Error('overheated tire did not lose grip');
  }],
  ['Tire: wear accumulates under slip and reduces grip', () => {
    const t = DA.tire.createTire();
    for (let i = 0; i < 2000; i++) t.update(1 / 120, { slipRatio: 0.5, slipAngle: 0.3, normalLoad: 4000 });
    if (t.state.wear <= 0) throw new Error('wear did not accumulate');
    const t2 = DA.tire.createTire();
    const fNew = t2.update(1 / 120, { slipRatio: 0.5, slipAngle: 0.3, normalLoad: 4000 }).Fx;
    const fWorn = t.update(1 / 120, { slipRatio: 0.5, slipAngle: 0.3, normalLoad: 4000 }).Fx;
    if (!(fNew > fWorn)) throw new Error('worn tire did not lose grip');
  }],
  ['Tire: model is deterministic for identical inputs', () => {
    const a = DA.tire.createTire();
    const b = DA.tire.createTire();
    for (let i = 0; i < 200; i++) {
      const inp = { slipRatio: (i % 5) / 5, slipAngle: (i % 3) / 3, normalLoad: 3000 + (i % 4) * 1000 };
      const ra = a.update(1 / 120, inp);
      const rb = b.update(1 / 120, inp);
      if (ra.Fx !== rb.Fx || ra.Fy !== rb.Fy) throw new Error('tire model not deterministic at step ' + i);
    }
  }],
];
