// DRIVE AMERICA — tests/presets.test.mjs
// Preset system and widget mixing (SPEC §6.2.1.1, issue #308).
import { DA } from './_setup.mjs';

// A simple in-memory storage backend (getItem/setItem).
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
  sys.registerWidget('speedo', { label: 'Speedometer', defaultVisible: true });
  sys.registerWidget('hud', { label: 'HUD', defaultVisible: true });
  sys.registerWidget('map', { label: 'Map', defaultVisible: false });
  sys.registerWidget('compass', { label: 'Compass', defaultVisible: false });
  sys.registerPreset('casual', { name: 'Casual', widgets: { speedo: true, hud: true, map: false, compass: false } });
  sys.registerPreset('racing', { name: 'Racing', widgets: { speedo: true, hud: false, map: true, compass: true } });
  return sys;
}

export const tests = [
  ['Presets: registerWidget and registerPreset store definitions', () => {
    const sys = makeSystem();
    if (sys.widgets.length !== 4) throw new Error('widget count wrong: ' + sys.widgets.length);
    if (sys.presets.length !== 2) throw new Error('preset count wrong: ' + sys.presets.length);
    const w = sys.widgets.find((x) => x.id === 'speedo');
    if (!w || w.label !== 'Speedometer' || w.defaultVisible !== true) throw new Error('widget def wrong: ' + JSON.stringify(w));
  }],
  ['Presets: presets switch widget visibility', () => {
    const sys = makeSystem();
    const casual = sys.selectPreset('casual');
    if (casual.hud !== true || casual.map !== false) throw new Error('casual visibility wrong: ' + JSON.stringify(casual));
    const racing = sys.selectPreset('racing');
    if (racing.hud !== false || racing.map !== true) throw new Error('racing visibility wrong: ' + JSON.stringify(racing));
    if (sys.getActivePreset() !== 'racing') throw new Error('active preset not set');
  }],
  ['Presets: individual widgets can override any preset', () => {
    const sys = makeSystem();
    sys.selectPreset('racing'); // hud: false
    // override hud to visible despite the racing preset
    const v = sys.setWidgetOverride('hud', true);
    if (v.hud !== true) throw new Error('override did not win over preset: ' + v.hud);
    // override map to hidden despite the racing preset (map: true)
    const v2 = sys.setWidgetOverride('map', false);
    if (v2.map !== false) throw new Error('override did not hide map: ' + v2.map);
    // switching presets keeps the overrides applied
    sys.selectPreset('casual');
    const v3 = sys.getVisibility();
    if (v3.hud !== true) throw new Error('override should persist across preset switch: ' + v3.hud);
    if (v3.map !== false) throw new Error('override should persist across preset switch: ' + v3.map);
  }],
  ['Presets: clearing an override reverts to the preset', () => {
    const sys = makeSystem();
    sys.selectPreset('racing');
    sys.setWidgetOverride('hud', true);
    if (sys.getVisibility().hud !== true) throw new Error('override should be active');
    sys.clearWidgetOverride('hud');
    if (sys.getVisibility().hud !== false) throw new Error('cleared override should revert to preset: ' + sys.getVisibility().hud);
  }],
  ['Presets: unspecified widgets fall back to defaults', () => {
    const sys = DA.presets.createPresetSystem({ storage: mockStorage() });
    sys.registerWidget('a', { defaultVisible: true });
    sys.registerWidget('b', { defaultVisible: false });
    sys.registerPreset('p', { widgets: { a: false } }); // b not mentioned
    sys.selectPreset('p');
    const v = sys.getVisibility();
    if (v.a !== false) throw new Error('a should follow preset: ' + v.a);
    if (v.b !== false) throw new Error('b should fall back to default: ' + v.b);
  }],
  ['Presets: preset selection persists', () => {
    const storage = mockStorage();
    const sys = DA.presets.createPresetSystem({ storage: storage });
    sys.registerWidget('speedo', { defaultVisible: true });
    sys.registerWidget('map', { defaultVisible: false });
    sys.registerPreset('racing', { widgets: { speedo: true, map: true } });
    sys.selectPreset('racing');
    sys.setWidgetOverride('map', false);
    if (!sys.save()) throw new Error('save should succeed');
    // fresh system, same storage
    const sys2 = DA.presets.createPresetSystem({ storage: storage });
    sys2.registerWidget('speedo', { defaultVisible: true });
    sys2.registerWidget('map', { defaultVisible: false });
    sys2.registerPreset('racing', { widgets: { speedo: true, map: true } });
    if (!sys2.load()) throw new Error('load should succeed');
    if (sys2.getActivePreset() !== 'racing') throw new Error('active preset not restored: ' + sys2.getActivePreset());
    const v = sys2.getVisibility();
    if (v.map !== false) throw new Error('override not restored: ' + v.map);
  }],
  ['Presets: load with no storage returns false', () => {
    const sys = DA.presets.createPresetSystem({ storage: null });
    if (sys.save() !== false) throw new Error('save with no storage should fail');
    if (sys.load() !== false) throw new Error('load with no storage should fail');
  }],
  ['Presets: unknown preset or widget raises', () => {
    const sys = makeSystem();
    let threw = false;
    try { sys.selectPreset('nope'); } catch (e) { threw = true; }
    if (!threw) throw new Error('selecting unknown preset should throw');
    threw = false;
    try { sys.setWidgetOverride('nope', true); } catch (e) { threw = true; }
    if (!threw) throw new Error('overriding unknown widget should throw');
  }],
  ['Presets: registerPreset rejects unknown widgets', () => {
    const sys = DA.presets.createPresetSystem({ storage: mockStorage() });
    sys.registerWidget('speedo', { defaultVisible: true });
    let threw = false;
    try { sys.registerPreset('bad', { widgets: { nonexistent: true } }); } catch (e) { threw = true; }
    if (!threw) throw new Error('preset referencing unknown widget should throw');
  }],
  ['Presets: reset clears preset and overrides', () => {
    const sys = makeSystem();
    sys.selectPreset('racing');
    sys.setWidgetOverride('hud', true);
    sys.reset();
    if (sys.getActivePreset() !== null) throw new Error('reset did not clear active preset');
    if (sys.getOverrides().hud !== undefined) throw new Error('reset did not clear overrides');
    // visibility falls back to defaults
    const v = sys.getVisibility();
    if (v.hud !== true) throw new Error('after reset, hud should be default visible: ' + v.hud);
  }],
];
