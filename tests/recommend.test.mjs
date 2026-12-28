// DRIVE AMERICA — tests/recommend.test.mjs
// Configuration recommendation and profiles (SPEC §7.1.3.1, issue #325).
import { DA } from './_setup.mjs';

const R = DA.recommend;

function mockStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    _raw: () => m,
  };
}

export const tests = [
  ['Recommend: recommendations come from measured results (high fps)', () => {
    const rec = R.recommendFromStats({ fps: 70, p95: 14, count: 60 });
    if (rec.tier !== 'high') throw new Error('70 fps should recommend high, got ' + rec.tier);
    if (rec.measuredFps !== 70) throw new Error('measuredFps should reflect input');
    if (rec.basedOn.indexOf('fps') < 0) throw new Error('decision must be based on measured fps');
  }],
  ['Recommend: recommendations come from measured results (medium fps)', () => {
    const rec = R.recommendFromStats({ fps: 45, p95: 22, count: 60 });
    if (rec.tier !== 'medium') throw new Error('45 fps should recommend medium, got ' + rec.tier);
  }],
  ['Recommend: recommendations come from measured results (low fps)', () => {
    const rec = R.recommendFromStats({ fps: 20, p95: 50, count: 60 });
    if (rec.tier !== 'low') throw new Error('20 fps should recommend low, got ' + rec.tier);
  }],
  ['Recommend: recommendations never promise unmeasurable targets (honesty gate)', () => {
    // Even if extra/unmeasurable fields are present, the recommendation is
    // derived only from measurable frame-time metrics.
    const rec = R.recommendFromStats({ fps: 70, p95: 14, count: 60, maxFps: 999, target: 'cinematic' });
    if (rec.basedOn.indexOf('fps') < 0) throw new Error('must be based on measured fps');
    // The reason must reference the measured fps, not an unmeasurable promise.
    if (rec.reason.indexOf('70') < 0) throw new Error('reason should reference measured fps');
    const low = R.recommendFromStats({ fps: 0, count: 0 });
    if (low.tier !== 'low') throw new Error('no/invalid fps should fall back to low, never over-promise');
    const noStats = R.recommendFromStats(null);
    if (noStats.tier !== 'low') throw new Error('missing stats must not over-promise');
  }],
  ['Recommend: profiles persist and restore', () => {
    const storage = mockStorage();
    const rec = R.createRecommender({ storage });
    rec.saveProfile('balanced', { tier: 'medium', source: 'manual' });
    const stored = JSON.parse(storage.getItem(R.PERSIST_KEY));
    if (!stored.balanced) throw new Error('profile should be persisted');
    // new engine reads from storage
    const rec2 = R.createRecommender({ storage });
    const loaded = rec2.loadProfile('balanced');
    if (!loaded) throw new Error('profile should restore');
    if (loaded.config.tier !== 'medium') throw new Error('restored tier wrong: ' + loaded.config.tier);
    if (rec2.listProfiles().length !== 1) throw new Error('listProfiles should report the restored profile');
  }],
  ['Recommend: manual override takes precedence over recommendations', () => {
    const rec = R.createRecommender({});
    rec.recommend({ fps: 70, p95: 14, count: 60 }); // recommends high
    rec.setManualOverride('low');
    const effective = rec.getEffectiveConfig();
    if (effective.tier !== 'low') throw new Error('manual override should win, got ' + effective.tier);
    if (effective.source !== 'manual') throw new Error('source should be manual');
    if (effective.overridden !== 'high') throw new Error('overridden should record the recommendation, got ' + effective.overridden);
  }],
  ['Recommend: no manual override uses the recommendation', () => {
    const rec = R.createRecommender({});
    const effective = rec.getEffectiveConfig({ fps: 45, p95: 22, count: 60 });
    if (effective.tier !== 'medium') throw new Error('should use recommendation, got ' + effective.tier);
    if (effective.source !== 'measured') throw new Error('source should be measured');
    if (effective.overridden !== null) throw new Error('nothing should be overridden');
  }],
  ['Recommend: manual override can be cleared', () => {
    const rec = R.createRecommender({});
    rec.recommend({ fps: 20, p95: 50, count: 60 }); // recommends low
    rec.setManualOverride('high');
    if (rec.getEffectiveConfig().tier !== 'high') throw new Error('override should apply');
    rec.setManualOverride(null);
    if (rec.getEffectiveConfig().tier !== 'low') throw new Error('clearing override should fall back to recommendation');
    if (rec.getManualOverride() !== null) throw new Error('override should be cleared');
  }],
  ['Recommend: deleteProfile removes a profile', () => {
    const storage = mockStorage();
    const rec = R.createRecommender({ storage });
    rec.saveProfile('a', { tier: 'high' });
    if (!rec.deleteProfile('a')) throw new Error('delete should succeed');
    if (rec.listProfiles().length !== 0) throw new Error('profile should be gone');
    if (rec.deleteProfile('missing') !== false) throw new Error('deleting missing should return false');
  }],
  ['Recommend: unknown tier throws on manual override', () => {
    const rec = R.createRecommender({});
    let threw = false;
    try { rec.setManualOverride('ultra'); } catch (e) { threw = true; }
    if (!threw) throw new Error('unknown tier should throw');
  }],
  ['Recommend: reset clears profiles, override, and persistence', () => {
    const storage = mockStorage();
    const rec = R.createRecommender({ storage });
    rec.saveProfile('a', { tier: 'high' });
    rec.setManualOverride('low');
    rec.reset();
    if (rec.listProfiles().length !== 0) throw new Error('profiles should be cleared');
    if (rec.getManualOverride() !== null) throw new Error('override should be cleared');
    if (storage.getItem(R.PERSIST_KEY) !== null) throw new Error('persistence should be cleared');
  }],
];
