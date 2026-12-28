// DRIVE AMERICA — tests/racingpreset.test.mjs
// Light Racing and Competitive Racing presets (SPEC §6.2.3.1, issue #311).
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
  DA.presets.registerRacingPresets(sys);
  return sys;
}

export const tests = [
  ['RacingPreset: registerRacingPresets registers racing widgets and presets', () => {
    const sys = makeSystem();
    const racingIds = sys.presets.map((p) => p.id).sort();
    if (racingIds.join(',') !== 'casual,competitiveRacing,driving,lightRacing') throw new Error('preset ids wrong: ' + racingIds.join(','));
    for (const w of DA.presets.RACING_WIDGETS) {
      if (!sys.widgets.find((x) => x.id === w.id)) throw new Error('racing widget not registered: ' + w.id);
    }
  }],
  ['RacingPreset: Light Racing shows route/timing/gear information', () => {
    const sys = makeSystem();
    const v = sys.selectPreset('lightRacing');
    if (v.speedo !== true) throw new Error('light racing should show speedo');
    if (v.gear !== true) throw new Error('light racing should show gear');
    if (v.timing !== true) throw new Error('light racing should show timing');
    if (v.route !== true) throw new Error('light racing should show route');
    if (v.telemetry !== true) throw new Error('light racing should show basic telemetry');
    if (v.tire !== false) throw new Error('light racing should hide tire info');
    if (v.hud !== false) throw new Error('light racing should hide hud');
  }],
  ['RacingPreset: Competitive Racing shows detailed telemetry', () => {
    const sys = makeSystem();
    const v = sys.selectPreset('competitiveRacing');
    if (v.telemetry !== true) throw new Error('competitive racing should show telemetry');
    if (v.tire !== true) throw new Error('competitive racing should show tire/vehicle info');
    if (v.gear !== true || v.timing !== true || v.route !== true) throw new Error('competitive racing should keep gear/timing/route');
    if (v.speedo !== true) throw new Error('competitive racing should show speedo');
  }],
  ['RacingPreset: Competitive adds detail over Light Racing', () => {
    const sys = makeSystem();
    const light = sys.selectPreset('lightRacing');
    const comp = sys.selectPreset('competitiveRacing');
    // competitive shows strictly more widgets than light (tire, map)
    let more = 0;
    for (const w of Object.keys(comp)) if (comp[w] && !light[w]) more++;
    if (more < 2) throw new Error('competitive should add detail over light, added ' + more);
    if (!(comp.tire && !light.tire)) throw new Error('competitive should add tire info');
  }],
  ['RacingPreset: both racing presets are selectable', () => {
    const sys = makeSystem();
    sys.selectPreset('lightRacing');
    if (sys.getActivePreset() !== 'lightRacing') throw new Error('light racing not active');
    if (sys.getVisibility().gear !== true) throw new Error('light racing visibility not applied');
    sys.selectPreset('competitiveRacing');
    if (sys.getActivePreset() !== 'competitiveRacing') throw new Error('competitive racing not active');
    if (sys.getVisibility().tire !== true) throw new Error('competitive racing visibility not applied');
  }],
  ['RacingPreset: both racing presets are configurable (overrides + persist)', () => {
    const storage = mockStorage();
    const sys = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys);
    DA.presets.registerRacingPresets(sys);
    sys.selectPreset('lightRacing');
    // override: force tire info on in the light racing preset
    sys.setWidgetOverride('tire', true);
    if (sys.getVisibility().tire !== true) throw new Error('override should force tire on');
    if (!sys.save()) throw new Error('save failed');
    // restore on a fresh system
    const sys2 = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys2);
    DA.presets.registerRacingPresets(sys2);
    if (!sys2.load()) throw new Error('load failed');
    if (sys2.getActivePreset() !== 'lightRacing') throw new Error('light racing not restored');
    if (sys2.getVisibility().tire !== true) throw new Error('override not restored');
    // competitive racing is selectable and persists too
    sys2.selectPreset('competitiveRacing');
    sys2.save();
    const sys3 = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys3);
    DA.presets.registerRacingPresets(sys3);
    sys3.load();
    if (sys3.getActivePreset() !== 'competitiveRacing') throw new Error('competitive racing not restored');
  }],
];
