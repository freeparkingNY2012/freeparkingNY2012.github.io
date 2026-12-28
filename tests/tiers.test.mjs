// DRIVE AMERICA — tests/tiers.test.mjs
// Quality tier presets (SPEC §7.2.2.1, issue #327).
import { DA } from './_setup.mjs';

const T = DA.tiers;

function mockStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

export const tests = [
  ['Tiers: each tier sets every axis consistently', () => {
    const axes = Object.keys(T.AXES);
    for (const name of Object.keys(T.TIERS)) {
      const tier = T.TIERS[name];
      for (const axis of axes) {
        if (!Object.prototype.hasOwnProperty.call(tier, axis)) {
          throw new Error('tier ' + name + ' missing axis ' + axis);
        }
      }
    }
  }],
  ['Tiers: high/medium/low are all present', () => {
    const names = Object.keys(T.TIERS).sort();
    if (names.join(',') !== 'high,low,medium') throw new Error('tiers wrong: ' + names.join(','));
  }],
  ['Tiers: tiers are progressively more demanding (high >= medium >= low)', () => {
    const h = T.TIERS.high, m = T.TIERS.medium, l = T.TIERS.low;
    if (!(h.resolutionScale >= m.resolutionScale && m.resolutionScale >= l.resolutionScale)) {
      throw new Error('resolution scale should be non-increasing');
    }
    const rank = { off: 0, low: 1, medium: 2, high: 3 };
    for (const axis of ['shadows', 'reflections', 'lighting', 'ao', 'volumetrics', 'particles', 'vegetation', 'lod', 'traffic', 'fidelity', 'postfx']) {
      if (!(rank[h[axis]] >= rank[m[axis]] && rank[m[axis]] >= rank[l[axis]])) {
        throw new Error('axis ' + axis + ' not progressively scaled');
      }
    }
  }],
  ['Tiers: selectable via the tier manager', () => {
    const mgr = T.createTierManager({});
    if (mgr.getTierName() !== 'medium') throw new Error('default should be medium, got ' + mgr.getTierName());
    mgr.selectTier('high');
    if (mgr.getTierName() !== 'high') throw new Error('selectTier failed');
    if (mgr.getTier().shadows !== 'high') throw new Error('getTier should return the selected tier config');
    mgr.selectTier('low');
    if (mgr.getTierName() !== 'low') throw new Error('selectTier to low failed');
  }],
  ['Tiers: selected tier persists and restores', () => {
    const storage = mockStorage();
    const mgr = T.createTierManager({ storage });
    mgr.selectTier('high');
    if (storage.getItem(T.PERSIST_KEY) !== 'high') throw new Error('tier should persist');
    // new manager reads from storage
    const mgr2 = T.createTierManager({ storage });
    if (mgr2.getTierName() !== 'high') throw new Error('tier should restore: ' + mgr2.getTierName());
  }],
  ['Tiers: invalid tier combinations are rejected', () => {
    // missing axis
    const missing = { shadows: 'high' };
    const err = T.validateCombination(missing);
    if (!err) throw new Error('a tier missing axes should be rejected');
    // out-of-range number
    const oor = Object.assign({}, T.TIERS.high, { resolutionScale: 5.0 });
    const err2 = T.validateCombination(oor);
    if (!err2) throw new Error('out-of-range resolution scale should be rejected');
    // invalid enum value
    const badEnum = Object.assign({}, T.TIERS.high, { shadows: 'ultra' });
    const err3 = T.validateCombination(badEnum);
    if (!err3) throw new Error('invalid enum value should be rejected');
  }],
  ['Tiers: selecting an unknown tier throws', () => {
    const mgr = T.createTierManager({});
    let threw = false;
    try { mgr.selectTier('ultra'); } catch (e) { threw = true; }
    if (!threw) throw new Error('unknown tier should throw');
  }],
  ['Tiers: a manager rejects construction with an invalid tier', () => {
    const badTiers = Object.assign({}, T.TIERS, { broken: { name: 'broken', shadows: 'high' } });
    let threw = false;
    try { T.createTierManager({ tiers: badTiers }); } catch (e) { threw = true; }
    if (!threw) throw new Error('invalid tier definition should throw on construction');
  }],
  ['Tiers: getTierConfig returns a copy (not the live object)', () => {
    const mgr = T.createTierManager({});
    const cfg = mgr.getTierConfig('low');
    cfg.shadows = 'high';
    const again = mgr.getTierConfig('low');
    if (again.shadows !== 'off') throw new Error('getTierConfig should return a copy');
  }],
  ['Tiers: reset returns to the default tier and clears persistence', () => {
    const storage = mockStorage();
    const mgr = T.createTierManager({ storage });
    mgr.selectTier('high');
    mgr.reset();
    if (mgr.getTierName() !== 'medium') throw new Error('reset should return to medium');
    if (storage.getItem(T.PERSIST_KEY) !== null) throw new Error('reset should clear persistence');
  }],
  ['Tiers: listTiers returns all tiers', () => {
    const mgr = T.createTierManager({});
    const list = mgr.listTiers().map((t) => t.name).sort();
    if (list.join(',') !== 'high,low,medium') throw new Error('listTiers wrong: ' + list.join(','));
  }],
];
