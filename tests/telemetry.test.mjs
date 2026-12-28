// DRIVE AMERICA — tests/telemetry.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Telemetry: collector accumulates distance and play time', () => {
    const t = DA.telemetry.createTelemetry();
    t.sample({ x: 0, z: 0, vx: 0, vz: 0 }, 0.1);
    t.sample({ x: 10, z: 0, vx: 10, vz: 0 }, 0.1);
    t.sample({ x: 10, z: 10, vx: 0, vz: 10 }, 0.1);
    const s = t.summary();
    if (Math.abs(s.distance - 20) > 1e-6) throw new Error('distance wrong: ' + s.distance);
    if (Math.abs(s.playTime - 0.3) > 1e-9) throw new Error('playTime wrong: ' + s.playTime);
    if (s.frames !== 3) throw new Error('frames wrong: ' + s.frames);
  }],
  ['Telemetry: tracks max speed and max damage', () => {
    const t = DA.telemetry.createTelemetry();
    t.sample({ x: 0, z: 0, vx: 5, vz: 0 }, 0.1, { damage: 0.1 });
    t.sample({ x: 1, z: 0, vx: 30, vz: 0 }, 0.1, { damage: 0.5 });
    t.sample({ x: 2, z: 0, vx: 10, vz: 0 }, 0.1, { damage: 0.2 });
    const s = t.summary();
    if (s.maxSpeed !== 30) throw new Error('maxSpeed wrong: ' + s.maxSpeed);
    if (s.maxDamage !== 0.5) throw new Error('maxDamage wrong: ' + s.maxDamage);
  }],
  ['Telemetry: reset clears all metrics', () => {
    const t = DA.telemetry.createTelemetry();
    t.sample({ x: 10, z: 10, vx: 5, vz: 5 }, 0.1);
    t.reset();
    const s = t.summary();
    if (s.frames !== 0 || s.distance !== 0 || s.playTime !== 0) throw new Error('reset did not clear');
  }],
  ['Telemetry: samples buffer is capped at maxSamples', () => {
    const t = DA.telemetry.createTelemetry({ maxSamples: 5 });
    for (let i = 0; i < 20; i++) t.sample({ x: i, z: 0, vx: 1, vz: 0 }, 0.1);
    if (t.summary().sampleCount !== 5) throw new Error('sample buffer not capped');
  }],
  ['Telemetry: validateState accepts a sane state', () => {
    const v = DA.telemetry.validateState({ x: 100, z: 200, vx: 10, vz: 5, yaw: 0.3 });
    if (v.length !== 0) throw new Error('sane state should have no violations: ' + v.join(','));
  }],
  ['Telemetry: validateState flags non-finite position', () => {
    const v = DA.telemetry.validateState({ x: NaN, z: 200, vx: 10, vz: 5, yaw: 0 });
    if (!v.some((x) => x.includes('non-finite position'))) throw new Error('should flag non-finite position');
  }],
  ['Telemetry: validateState flags excessive speed', () => {
    const v = DA.telemetry.validateState({ x: 0, z: 0, vx: 200, vz: 0, yaw: 0 });
    if (!v.some((x) => x.includes('speed above max'))) throw new Error('should flag excessive speed');
  }],
  ['Telemetry: validateState flags out-of-bounds position', () => {
    const v = DA.telemetry.validateState({ x: 999999, z: 0, vx: 1, vz: 0, yaw: 0 });
    if (!v.some((x) => x.includes('position out of bounds'))) throw new Error('should flag out-of-bounds');
  }],
  ['Telemetry: validateState flags excessive speed variance', () => {
    const prev = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0 };
    const cur = { x: 1, z: 0, vx: 100, vz: 0, yaw: 0 };
    const v = DA.telemetry.validateState(cur, prev);
    if (!v.some((x) => x.includes('variance'))) throw new Error('should flag speed variance');
  }],
  ['Telemetry: validateSummary flags a blowup summary', () => {
    const v = DA.telemetry.validateSummary({ maxSpeed: 200, maxDamage: 1, distance: 10, playTime: 5, frames: 10, avgFrameTime: 0.016 });
    if (!v.some((x) => x.includes('maxSpeed'))) throw new Error('should flag maxSpeed');
  }],
  ['Telemetry: validateSummary accepts a clean summary', () => {
    const v = DA.telemetry.validateSummary({ maxSpeed: 50, maxDamage: 0.3, distance: 100, playTime: 10, frames: 600, avgFrameTime: 0.016 });
    if (v.length !== 0) throw new Error('clean summary should pass: ' + v.join(','));
  }],
];
