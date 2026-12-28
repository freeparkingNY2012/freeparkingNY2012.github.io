// DRIVE AMERICA — tests/presetcontent.test.mjs
// Driving and Casual presets (SPEC §6.2.2.1, issue #309).
import { DA } from './_setup.mjs';

function mockStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

function makeSystem() {
  const sys = DA.presets.createPresetSystem({ storage: mockStorage() });
  DA.presets.registerStandardPresets(sys);
  return sys;
}

export const tests = [
  ['PresetContent: registerStandardPresets registers widgets and presets', () => {
    const sys = makeSystem();
    if (sys.widgets.length !== DA.presets.STANDARD_WIDGETS.length) throw new Error('widget count mismatch');
    if (sys.presets.length !== 2) throw new Error('expected driving + casual presets, got ' + sys.presets.length);
    const ids = sys.presets.map((p) => p.id).sort();
    if (ids.join(',') !== 'casual,driving') throw new Error('preset ids wrong: ' + ids.join(','));
  }],
  ['PresetContent: Driving shows only essential information', () => {
    const sys = makeSystem();
    const v = sys.selectPreset('driving');
    // minimal HUD: only the speedometer is essential
    if (v.speedo !== true) throw new Error('driving should show speedo');
    for (const w of ['hud', 'map', 'compass', 'assists', 'telemetry']) {
      if (v[w] !== false) throw new Error('driving should hide ' + w + ': ' + v[w]);
    }
  }],
  ['PresetContent: Casual adds approachable aids and information', () => {
    const sys = makeSystem();
    const v = sys.selectPreset('casual');
    if (v.speedo !== true) throw new Error('casual should show speedo');
    if (v.hud !== true) throw new Error('casual should show hud');
    if (v.map !== true) throw new Error('casual should show map');
    if (v.compass !== true) throw new Error('casual should show compass');
    if (v.assists !== true) throw new Error('casual should show assists');
    // casual shows strictly more widgets than driving (approachable aids)
    const driving = sys.selectPreset('driving');
    let casualMore = 0;
    for (const w of Object.keys(v)) if (v[w] && !driving[w]) casualMore++;
    if (casualMore < 4) throw new Error('casual should add aids over driving, added ' + casualMore);
  }],
  ['PresetContent: both presets are selectable', () => {
    const sys = makeSystem();
    sys.selectPreset('driving');
    if (sys.getActivePreset() !== 'driving') throw new Error('driving not active');
    sys.selectPreset('casual');
    if (sys.getActivePreset() !== 'casual') throw new Error('casual not active');
    if (sys.getVisibility().hud !== true) throw new Error('casual visibility not applied after switch');
  }],
  ['PresetContent: both presets persist', () => {
    const storage = mockStorage();
    const sys = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys);
    sys.selectPreset('casual');
    if (!sys.save()) throw new Error('save failed');
    const sys2 = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys2);
    if (!sys2.load()) throw new Error('load failed');
    if (sys2.getActivePreset() !== 'casual') throw new Error('casual preset not restored: ' + sys2.getActivePreset());
    if (sys2.getVisibility().map !== true) throw new Error('casual visibility not restored');
    // switching and re-persisting driving also persists
    sys2.selectPreset('driving');
    sys2.save();
    const sys3 = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys3);
    sys3.load();
    if (sys3.getActivePreset() !== 'driving') throw new Error('driving preset not restored');
    if (sys3.getVisibility().speedo !== true || sys3.getVisibility().hud !== false) throw new Error('driving visibility not restored');
  }],
  ['PresetContent: overrides still mix with the built-in presets', () => {
    const sys = makeSystem();
    sys.selectPreset('driving'); // minimal
    // a user can force the map on even in the minimal Driving preset
    sys.setWidgetOverride('map', true);
    const v = sys.getVisibility();
    if (v.map !== true) throw new Error('override should force map on in driving');
    if (v.speedo !== true) throw new Error('driving essentials should remain');
  }],
];
