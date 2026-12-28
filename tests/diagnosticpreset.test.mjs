// DRIVE AMERICA — tests/diagnosticpreset.test.mjs
// Performance Monitoring and Debugging presets (SPEC §6.2.4.1, issue #313).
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
  DA.presets.registerDiagnosticPresets(sys);
  return sys;
}

export const tests = [
  ['DiagnosticPreset: registerDiagnosticPresets registers widgets and presets', () => {
    const sys = makeSystem();
    const ids = sys.presets.map((p) => p.id).sort();
    if (ids.join(',') !== 'casual,competitiveRacing,debugging,driving,lightRacing,performance') throw new Error('preset ids wrong: ' + ids.join(','));
    for (const w of DA.presets.DIAGNOSTIC_WIDGETS) {
      if (!sys.widgets.find((x) => x.id === w.id)) throw new Error('diagnostic widget not registered: ' + w.id);
    }
  }],
  ['DiagnosticPreset: Performance preset shows measurable frame diagnostics', () => {
    const sys = makeSystem();
    const v = sys.selectPreset('performance');
    if (v.fps !== true) throw new Error('performance should show fps');
    if (v.frameTime !== true) throw new Error('performance should show frame time');
    if (v.diagnostics !== true) throw new Error('performance should show diagnostics');
    // driving/racing widgets are off in a diagnostic preset
    if (v.speedo !== false || v.hud !== false || v.gear !== false || v.tire !== false) throw new Error('performance should hide non-diagnostic widgets');
    // world/physics state is not part of the performance preset
    if (v.coords !== false || v.physics !== false) throw new Error('performance should hide world/physics state');
  }],
  ['DiagnosticPreset: Debugging preset shows world and physics state', () => {
    const sys = makeSystem();
    const v = sys.selectPreset('debugging');
    // world state
    if (v.coords !== true) throw new Error('debugging should show coordinates');
    if (v.seed !== true) throw new Error('debugging should show seed/chunks');
    // physics + AI state
    if (v.physics !== true) throw new Error('debugging should show physics state');
    if (v.ai !== true) throw new Error('debugging should show AI state');
    if (v.logs !== true) throw new Error('debugging should show logs');
    if (v.devControls !== true) throw new Error('debugging should show developer controls');
    // frame diagnostics are also present
    if (v.fps !== true || v.frameTime !== true) throw new Error('debugging should show frame diagnostics');
    // driving widgets off
    if (v.speedo !== false || v.hud !== false) throw new Error('debugging should hide driving widgets');
  }],
  ['DiagnosticPreset: Debugging shows more state than Performance', () => {
    const sys = makeSystem();
    const perf = sys.selectPreset('performance');
    const dbg = sys.selectPreset('debugging');
    let more = 0;
    for (const w of Object.keys(dbg)) if (dbg[w] && !perf[w]) more++;
    if (more < 6) throw new Error('debugging should add world/physics/AI state over performance, added ' + more);
  }],
  ['DiagnosticPreset: both presets are selectable', () => {
    const sys = makeSystem();
    sys.selectPreset('performance');
    if (sys.getActivePreset() !== 'performance') throw new Error('performance not active');
    if (sys.getVisibility().fps !== true) throw new Error('performance visibility not applied');
    sys.selectPreset('debugging');
    if (sys.getActivePreset() !== 'debugging') throw new Error('debugging not active');
    if (sys.getVisibility().physics !== true) throw new Error('debugging visibility not applied');
  }],
  ['DiagnosticPreset: both presets are configurable (overrides + persist)', () => {
    const storage = mockStorage();
    const sys = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys);
    DA.presets.registerRacingPresets(sys);
    DA.presets.registerDiagnosticPresets(sys);
    sys.selectPreset('performance');
    // override: force physics state on in the performance preset
    sys.setWidgetOverride('physics', true);
    if (sys.getVisibility().physics !== true) throw new Error('override should force physics on');
    if (!sys.save()) throw new Error('save failed');
    const sys2 = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys2);
    DA.presets.registerRacingPresets(sys2);
    DA.presets.registerDiagnosticPresets(sys2);
    if (!sys2.load()) throw new Error('load failed');
    if (sys2.getActivePreset() !== 'performance') throw new Error('performance not restored');
    if (sys2.getVisibility().physics !== true) throw new Error('override not restored');
    // debugging selectable and persists
    sys2.selectPreset('debugging');
    sys2.save();
    const sys3 = DA.presets.createPresetSystem({ storage: storage });
    DA.presets.registerStandardPresets(sys3);
    DA.presets.registerRacingPresets(sys3);
    DA.presets.registerDiagnosticPresets(sys3);
    sys3.load();
    if (sys3.getActivePreset() !== 'debugging') throw new Error('debugging not restored');
    if (sys3.getVisibility().ai !== true) throw new Error('debugging visibility not restored');
  }],
];
