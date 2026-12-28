// DRIVE AMERICA — tests/config.test.mjs
import { DA } from './_setup.mjs';

export const tests = [
  ['Config: defaults covers all schema sections', () => {
    const d = DA.config.defaults();
    for (const section of Object.keys(DA.config.SCHEMA)) {
      if (!d[section]) throw new Error('missing section ' + section);
    }
    // render.drawDistance default is 2
    if (d.render.drawDistance !== 2) throw new Error('drawDistance default wrong');
  }],
  ['Config: merge applies valid user overrides', () => {
    const { config, errors } = DA.config.merge({ render: { drawDistance: 3 }, physics: { damageScale: 2 } });
    if (errors.length !== 0) throw new Error('unexpected errors: ' + errors.join(','));
    if (config.render.drawDistance !== 3) throw new Error('override not applied');
    if (config.physics.damageScale !== 2) throw new Error('override not applied');
  }],
  ['Config: merge rejects out-of-range numbers', () => {
    const { config, errors } = DA.config.merge({ render: { drawDistance: 99 } });
    if (!errors.some((e) => e.includes('drawDistance'))) throw new Error('should reject out-of-range');
    if (config.render.drawDistance !== 2) throw new Error('should fall back to default');
  }],
  ['Config: merge rejects invalid select values', () => {
    const { errors } = DA.config.merge({ render: { shadowQuality: 'ultra' } });
    if (!errors.some((e) => e.includes('shadowQuality'))) throw new Error('should reject invalid option');
  }],
  ['Config: merge rejects wrong types', () => {
    const { errors } = DA.config.merge({ physics: { dt: 'fast' } });
    if (!errors.some((e) => e.includes('dt'))) throw new Error('should reject wrong type');
  }],
  ['Config: merge rejects unknown sections and keys', () => {
    const { errors } = DA.config.merge({ bogus: { x: 1 }, render: { nope: 5 } });
    if (!errors.some((e) => e.includes('bogus'))) throw new Error('should reject unknown section');
    if (!errors.some((e) => e.includes('render.nope'))) throw new Error('should reject unknown key');
  }],
  ['Config: save and load round-trip through a mock storage', () => {
    const store = {};
    const mock = {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = v; },
    };
    const cfg = DA.config.defaults();
    cfg.render.tonemap = 'aces';
    DA.config.save(cfg, mock);
    const loaded = DA.config.load(mock);
    if (loaded.render.tonemap !== 'aces') throw new Error('round-trip lost value');
  }],
  ['Config: load with no storage returns defaults', () => {
    const d = DA.config.load(null);
    if (d.render.drawDistance !== 2) throw new Error('should return defaults');
  }],
  ['Config: load with corrupt data returns defaults', () => {
    const mock = { getItem: () => '{not json', setItem: () => {} };
    const d = DA.config.load(mock);
    if (d.render.drawDistance !== 2) throw new Error('corrupt data should fall back to defaults');
  }],
  ['Config: defaults are a fresh object each call', () => {
    const a = DA.config.defaults();
    const b = DA.config.defaults();
    a.render.drawDistance = 99;
    if (b.render.drawDistance !== 2) throw new Error('defaults should be independent copies');
  }],
];
