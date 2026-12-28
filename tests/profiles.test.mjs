// DRIVE AMERICA — tests/profiles.test.mjs
// Simulation profile system (SPEC §6.3.1.1, issue #314).
import { DA } from './_setup.mjs';

function mockStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

export const tests = [
  ['Profiles: system exposes all four profiles', () => {
    const sys = DA.profiles.createProfileSystem({ storage: mockStorage() });
    const ids = sys.profiles.map((p) => p.id).sort();
    if (ids.join(',') !== 'arcade,assisted,hardcore,simulation') throw new Error('profile ids wrong: ' + ids.join(','));
  }],
  ['Profiles: each profile applies its assist and detail settings', () => {
    const sys = DA.profiles.createProfileSystem({ storage: mockStorage() });
    // arcade: heavy assists, basic detail
    let s = sys.selectProfile('arcade');
    if (s.assists.stabilityControl !== true || s.assists.autoSteering !== true) throw new Error('arcade assists wrong: ' + JSON.stringify(s.assists));
    if (s.detail.damageModel !== 'off') throw new Error('arcade detail wrong');
    // simulation: light assists, standard detail
    s = sys.selectProfile('simulation');
    if (s.assists.stabilityControl !== false || s.assists.tractionControl !== false) throw new Error('simulation assists wrong');
    if (s.detail.tireModel !== 'standard') throw new Error('simulation detail wrong');
    // hardcore: no assists, full detail
    s = sys.selectProfile('hardcore');
    if (s.assists.antiLockBrake !== false || s.assists.autoBraking !== false) throw new Error('hardcore assists wrong');
    if (s.detail.damageModel !== 'full' || s.detail.tireModel !== 'full') throw new Error('hardcore detail wrong');
  }],
  ['Profiles: assist strength scales arcade -> hardcore', () => {
    const sys = DA.profiles.createProfileSystem({ storage: mockStorage() });
    const arcade = sys.selectProfile('arcade').assists;
    const hardcore = sys.selectProfile('hardcore').assists;
    if (!(arcade.rubberBand > hardcore.rubberBand)) throw new Error('arcade should have more rubber band than hardcore');
    const assisted = sys.selectProfile('assisted').assists;
    if (!(arcade.rubberBand > assisted.rubberBand && assisted.rubberBand > hardcore.rubberBand)) throw new Error('rubber band should scale down arcade->assisted->hardcore');
  }],
  ['Profiles: the underlying model remains the same across profiles', () => {
    const sys = DA.profiles.createProfileSystem({ storage: mockStorage() });
    const models = [];
    for (const id of ['arcade', 'assisted', 'simulation', 'hardcore']) {
      sys.selectProfile(id);
      models.push(JSON.stringify(sys.getModelConfig()));
    }
    for (const m of models) if (m !== models[0]) throw new Error('model config differs across profiles');
    if (sys.getModelConfig().model !== DA.profiles.MODEL_CONFIG.model) throw new Error('model config should match the shared model');
  }],
  ['Profiles: profile selection persists', () => {
    const storage = mockStorage();
    const sys = DA.profiles.createProfileSystem({ storage: storage });
    sys.selectProfile('simulation');
    if (!sys.save()) throw new Error('save failed');
    const sys2 = DA.profiles.createProfileSystem({ storage: storage });
    if (!sys2.load()) throw new Error('load failed');
    if (sys2.getActiveProfile() !== 'simulation') throw new Error('profile not restored: ' + sys2.getActiveProfile());
    const s = sys2.getSettings();
    if (s.assists.antiLockBrake !== true) throw new Error('restored settings wrong');
    // switching and re-persisting also works
    sys2.selectProfile('arcade');
    sys2.save();
    const sys3 = DA.profiles.createProfileSystem({ storage: storage });
    sys3.load();
    if (sys3.getActiveProfile() !== 'arcade') throw new Error('arcade not restored');
  }],
  ['Profiles: unknown profile raises', () => {
    const sys = DA.profiles.createProfileSystem({ storage: mockStorage() });
    let threw = false;
    try { sys.selectProfile('nope'); } catch (e) { threw = true; }
    if (!threw) throw new Error('selecting unknown profile should throw');
  }],
  ['Profiles: getSettings returns a fresh copy (no mutation leaks)', () => {
    const sys = DA.profiles.createProfileSystem({ storage: mockStorage() });
    sys.selectProfile('arcade');
    const a = sys.getSettings();
    a.assists.stabilityControl = false; // mutate the returned copy
    const b = sys.getSettings();
    if (b.assists.stabilityControl !== true) throw new Error('mutating settings copy leaked into the system');
  }],
  ['Profiles: reset clears the active profile', () => {
    const sys = DA.profiles.createProfileSystem({ storage: mockStorage() });
    sys.selectProfile('hardcore');
    sys.reset();
    if (sys.getActiveProfile() !== null) throw new Error('reset did not clear profile');
    if (sys.getSettings().assists !== undefined && Object.keys(sys.getSettings().assists).length !== 0) throw new Error('reset should clear settings');
  }],
];
