// DRIVE AMERICA — tests/transmission.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Transmission: gear ratios decrease through the gearbox', () => {
    const t = DA.transmission.createTransmission();
    const ratios = [];
    for (let g = 1; g <= t.numGears(); g++) {
      t.setGear(g);
      ratios.push(t.gearRatio());
    }
    for (let i = 1; i < ratios.length; i++) {
      if (!(ratios[i] < ratios[i - 1])) throw new Error('gear ratios not decreasing: ' + ratios.join(','));
    }
  }],
  ['Transmission: automatic upshifts above shift RPM', () => {
    const t = DA.transmission.createTransmission({ shiftUpRpm: 6000 });
    t.setGear(1);
    // spin wheels fast enough to raise RPM above shift-up in 1st gear
    t.autoShift(200); // rad/s -> high RPM in low gear
    if (t.state.gear <= 1) throw new Error('did not upshift from gear 1');
  }],
  ['Transmission: automatic downshifts below shift RPM', () => {
    const t = DA.transmission.createTransmission({ shiftDownRpm: 3000 });
    t.setGear(t.numGears());
    // crawl slowly so RPM drops below shift-down
    t.autoShift(1);
    if (t.state.gear >= t.numGears()) throw new Error('did not downshift from top gear');
  }],
  ['Transmission: manual gear setting is clamped to valid range', () => {
    const t = DA.transmission.createTransmission();
    t.setAuto(false);
    t.setGear(0);
    if (t.state.gear !== 1) throw new Error('gear 0 not clamped to 1');
    t.setGear(999);
    if (t.state.gear !== t.numGears()) throw new Error('gear 999 not clamped to top');
  }],
  ['Transmission: open differential delivers equal torque to both wheels', () => {
    const t = DA.transmission.createTransmission({ diffType: DA.transmission.DIFF.OPEN });
    t.setGear(1);
    const r = t.apply({ engineTorque: 100, wheelAngularVels: [10, 5] });
    if (Math.abs(r.left - r.right) > 1e-9) throw new Error('open diff did not split torque equally');
  }],
  ['Transmission: LSD biases torque toward the slower wheel', () => {
    const t = DA.transmission.createTransmission({ diffType: DA.transmission.DIFF.LSD, lsdBias: 0.6 });
    t.setGear(1);
    // left wheel slower (10) than right (20): left should receive more torque.
    const r = t.apply({ engineTorque: 100, wheelAngularVels: [10, 20] });
    if (!(r.left > r.right)) throw new Error('LSD did not bias torque to slower wheel: L=' + r.left + ' R=' + r.right);
  }],
  ['Transmission: locking differential forces equal torque', () => {
    const t = DA.transmission.createTransmission({ diffType: DA.transmission.DIFF.LOCK });
    t.setGear(1);
    const r = t.apply({ engineTorque: 100, wheelAngularVels: [5, 25] });
    if (Math.abs(r.left - r.right) > 1e-9) throw new Error('locking diff did not split torque equally');
  }],
  ['Transmission: drivetrain losses reduce delivered torque', () => {
    const t = DA.transmission.createTransmission({ drivetrainLoss: 0.2 });
    t.setGear(1);
    const ratio = t.gearRatio();
    const r = t.apply({ engineTorque: 100, wheelAngularVels: [10, 10] });
    const expected = 100 * ratio * (1 - 0.2) * 0.5;
    if (Math.abs(r.left - expected) > 1e-6) throw new Error('drivetrain loss not applied: ' + r.left + ' vs ' + expected);
  }],
  ['Transmission: driven wheels reflect drive type', () => {
    const fwd = DA.transmission.createTransmission({ drive: 'fwd' });
    const rwd = DA.transmission.createTransmission({ drive: 'rwd' });
    const awd = DA.transmission.createTransmission({ drive: 'awd' });
    if (fwd.drivenWheels().length !== 2) throw new Error('fwd should drive 2 wheels');
    if (rwd.drivenWheels().length !== 2) throw new Error('rwd should drive 2 wheels');
    if (awd.drivenWheels().length !== 4) throw new Error('awd should drive 4 wheels');
    if (fwd.drivenWheels()[0] !== 0) throw new Error('fwd should drive front wheels');
    if (rwd.drivenWheels()[0] !== 2) throw new Error('rwd should drive rear wheels');
  }],
  ['Transmission: model is deterministic for identical inputs', () => {
    const a = DA.transmission.createTransmission({ diffType: DA.transmission.DIFF.LSD });
    const b = DA.transmission.createTransmission({ diffType: DA.transmission.DIFF.LSD });
    a.setGear(2); b.setGear(2);
    for (let i = 0; i < 50; i++) {
      const inp = { engineTorque: 80 + (i % 5) * 10, wheelAngularVels: [10 + i, 20 + (i % 3)] };
      const ra = a.apply(inp), rb = b.apply(inp);
      if (ra.left !== rb.left || ra.right !== rb.right) throw new Error('transmission not deterministic at step ' + i);
    }
  }],
];
