// DRIVE AMERICA — tests/adaptive.test.mjs
// Adaptive quality controller (SPEC §7.2.1.1, issue #326).
import { DA } from './_setup.mjs';

const A = DA.adaptive;

// Feed `n` frames of a given duration through the controller.
function feed(ctrl, n, ms) {
  let last = ctrl.getTier();
  for (let i = 0; i < n; i++) last = ctrl.evaluate(ms);
  return last;
}

export const tests = [
  ['Adaptive: quality adjusts down from slow frame times', () => {
    const ctrl = A.createAdaptiveController({ settings: ['high', 'medium', 'low'] });
    if (ctrl.getTier() !== 'high') throw new Error('should start at high');
    const tier = feed(ctrl, 120, 40); // 40ms mean, well above slow threshold
    if (tier !== 'low') throw new Error('slow frames should step quality down to low, got ' + tier);
    if (ctrl.getChangeCount() < 2) throw new Error('should make tiered step changes, got ' + ctrl.getChangeCount());
  }],
  ['Adaptive: quality adjusts up from fast frame times', () => {
    // start at low; fast frames should step back up
    const ctrl = A.createAdaptiveController({ settings: ['high', 'medium', 'low'], manual: 'low' });
    ctrl.setAuto();
    if (ctrl.getTier() !== 'low') throw new Error('should start at low');
    const tier = feed(ctrl, 80, 12); // 12ms mean, well below fast threshold
    if (tier !== 'high') throw new Error('fast frames should step quality up to high, got ' + tier);
  }],
  ['Adaptive: adjustments avoid oscillation (stability guards)', () => {
    const ctrl = A.createAdaptiveController({ settings: ['high', 'medium', 'low'] });
    // Alternate slow/fast frames aggressively — stability guards should limit
    // the number of changes rather than flip-flopping every frame.
    let changes = 0;
    const prev = ctrl.getTier();
    for (let i = 0; i < 200; i++) {
      const ms = (i % 2 === 0) ? 40 : 12;
      ctrl.evaluate(ms);
      const t = ctrl.getTier();
      if (t !== prev) { changes++; }
    }
    // With cooldown + sustained thresholds, changes must be far fewer than
    // the number of alternations.
    if (changes > 3) throw new Error('should not oscillate, changes=' + changes);
    if (ctrl.getChangeCount() > 3) throw new Error('change history should be bounded, got ' + ctrl.getChangeCount());
  }],
  ['Adaptive: user manual settings are respected', () => {
    const ctrl = A.createAdaptiveController({ settings: ['high', 'medium', 'low'] });
    ctrl.setManual('low');
    if (ctrl.isAuto() !== false) throw new Error('manual mode should be off');
    const tier = feed(ctrl, 100, 40); // very slow frames
    if (tier !== 'low') throw new Error('manual setting must not be overridden by slow frames, got ' + tier);
    if (ctrl.getChangeCount() !== 0) throw new Error('no changes should occur in manual mode');
  }],
  ['Adaptive: setAuto re-enables automatic control', () => {
    const ctrl = A.createAdaptiveController({ settings: ['high', 'medium', 'low'] });
    ctrl.setManual('low');
    ctrl.setAuto();
    if (ctrl.isAuto() !== true) throw new Error('setAuto should re-enable auto');
    const tier = feed(ctrl, 80, 12); // fast
    if (tier !== 'high') throw new Error('auto should resume adjusting after setAuto, got ' + tier);
  }],
  ['Adaptive: default tiers are high/medium/low', () => {
    const ctrl = A.createAdaptiveController({});
    const t = ctrl.tiers.slice();
    if (t.join(',') !== 'high,medium,low') throw new Error('default tiers wrong: ' + t.join(','));
  }],
  ['Adaptive: enough samples before any adjustment (window warm-up)', () => {
    const ctrl = A.createAdaptiveController({ settings: ['high', 'medium', 'low'] });
    let changed = false;
    for (let i = 0; i < 9; i++) {
      if (ctrl.evaluate(40) !== 'high') changed = true;
    }
    if (changed) throw new Error('should not adjust before warm-up completes');
    if (ctrl.getChangeCount() !== 0) throw new Error('no change before warm-up');
  }],
  ['Adaptive: getStats returns rolling mean/p95', () => {
    const ctrl = A.createAdaptiveController({});
    ctrl.evaluate(10);
    ctrl.evaluate(20);
    ctrl.evaluate(30);
    const s = ctrl.getStats();
    if (s.count !== 3) throw new Error('count wrong: ' + s.count);
    if (Math.abs(s.mean - 20) > 1e-9) throw new Error('mean wrong: ' + s.mean);
    if (s.p95 < 20 || s.p95 > 30) throw new Error('p95 should be near max: ' + s.p95);
  }],
  ['Adaptive: unknown tier throws on setManual', () => {
    const ctrl = A.createAdaptiveController({});
    let threw = false;
    try { ctrl.setManual('ultra'); } catch (e) { threw = true; }
    if (!threw) throw new Error('unknown tier should throw');
  }],
  ['Adaptive: reset preserves manual lock or restores auto', () => {
    const ctrl = A.createAdaptiveController({ settings: ['high', 'medium', 'low'] });
    ctrl.setManual('medium');
    ctrl.reset();
    if (ctrl.isAuto() !== false) throw new Error('reset should keep manual lock');
    if (ctrl.getTier() !== 'medium') throw new Error('reset should preserve manual tier');

    const ctrl2 = A.createAdaptiveController({ settings: ['high', 'medium', 'low'] });
    feed(ctrl2, 60, 40); // steps down
    ctrl2.reset();
    if (ctrl2.isAuto() !== true) throw new Error('reset should restore auto mode');
    if (ctrl2.getChangeCount() !== 0) throw new Error('reset should clear history');
  }],
];
