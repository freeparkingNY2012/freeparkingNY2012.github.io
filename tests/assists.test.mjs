// DRIVE AMERICA — tests/assists.test.mjs
// Assists configuration (SPEC §6.3.2.1, issue #316).
import { DA } from './_setup.mjs';

function mockStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

const A = DA.assists;

// A baseline simulation state with all assist fields at a neutral baseline.
function baseSim() {
  return {
    speed: 10,
    wheelLockPrevention: 0,
    tractionLimit: 0,
    autoCounterSteer: 0,
    steeringAssist: 0,
    damageScale: 0,
    tireTempModel: 0,
    tireWearModel: 0,
    failureModel: 0,
    weatherGrip: 0,
    fuelManagement: 0,
  };
}

export const tests = [
  ['Assists: defaults cover all assist toggles', () => {
    const cfg = A.createAssistConfig({ storage: mockStorage() });
    const s = cfg.getSettings();
    for (const id of Object.keys(A.ASSIST_DEFAULTS)) {
      if (!(id in s)) throw new Error('missing default for ' + id);
    }
    if (s.abs !== true || s.mechanicalFailures !== false) throw new Error('default values wrong');
  }],
  ['Assists: each assist toggle changes its system behavior', () => {
    const cfg = A.createAssistConfig({ storage: mockStorage() });
    // turn ABS off -> its modifier becomes 0
    cfg.toggle('abs', false);
    if (cfg.getModifiers().abs !== 0) throw new Error('ABS off should neutralize its modifier');
    // turn ABS on -> modifier applies
    cfg.toggle('abs', true);
    if (cfg.getModifiers().abs !== 1) throw new Error('ABS on should apply its modifier');
    // traction control
    cfg.toggle('tractionControl', false);
    if (cfg.getModifiers().tractionControl !== 0) throw new Error('traction off should neutralize');
    cfg.toggle('tractionControl', true);
    if (cfg.getModifiers().tractionControl !== 0.9) throw new Error('traction on should apply 0.9');
    // mechanical failures
    cfg.toggle('mechanicalFailures', true);
    if (cfg.getModifiers().mechanicalFailures !== 1) throw new Error('mechanical failures on should apply');
  }],
  ['Assists: applyTo applies the assist field when on', () => {
    const cfg = A.createAssistConfig({ storage: mockStorage() });
    cfg.toggle('abs', true);
    cfg.toggle('tractionControl', true);
    const out = cfg.applyTo(baseSim());
    if (out.wheelLockPrevention !== 1) throw new Error('ABS should set wheelLockPrevention');
    if (out.tractionLimit !== 0.9) throw new Error('traction should set tractionLimit');
  }],
  ['Assists: disabled assists do not affect the model when off', () => {
    const cfg = A.createAssistConfig({ storage: mockStorage() });
    // turn every assist off
    for (const id of Object.keys(A.ASSIST_DEFAULTS)) {
      cfg.toggle(id, id === 'steeringAssistance' || id === 'damageSeverity' ? 0 : false);
    }
    const sim = baseSim();
    const out = cfg.applyTo(sim);
    // every assist field must remain at its baseline (unchanged)
    for (const field of Object.keys(A.ASSIST_FIELDS)) {
      const id = Object.keys(A.ASSIST_FIELDS).find((k) => A.ASSIST_FIELDS[k] === field);
      if (out[field] !== sim[field]) throw new Error('off assist ' + id + ' affected ' + field + ': ' + out[field] + ' vs ' + sim[field]);
    }
  }],
  ['Assists: level toggles (steeringAssistance, damageSeverity) scale the modifier', () => {
    const cfg = A.createAssistConfig({ storage: mockStorage() });
    cfg.toggle('steeringAssistance', 0.5);
    if (Math.abs(cfg.getModifiers().steeringAssistance - 0.5) > 1e-9) throw new Error('steering assist level not applied');
    cfg.toggle('damageSeverity', 0.0);
    if (cfg.getModifiers().damageSeverity !== 0) throw new Error('damage severity 0 should neutralize');
    cfg.toggle('damageSeverity', 1.0);
    if (cfg.getModifiers().damageSeverity !== 1) throw new Error('damage severity 1 should apply');
  }],
  ['Assists: settings persist and restore', () => {
    const storage = mockStorage();
    const cfg = A.createAssistConfig({ storage: storage });
    cfg.toggle('abs', false);
    cfg.toggle('mechanicalFailures', true);
    cfg.toggle('steeringAssistance', 0.7);
    if (!cfg.save()) throw new Error('save failed');
    const cfg2 = A.createAssistConfig({ storage: storage });
    if (!cfg2.load()) throw new Error('load failed');
    const s = cfg2.getSettings();
    if (s.abs !== false) throw new Error('abs not restored');
    if (s.mechanicalFailures !== true) throw new Error('mechanicalFailures not restored');
    if (Math.abs(s.steeringAssistance - 0.7) > 1e-9) throw new Error('steeringAssistance not restored');
  }],
  ['Assists: unknown assist raises', () => {
    const cfg = A.createAssistConfig({ storage: mockStorage() });
    let threw = false;
    try { cfg.toggle('nonexistent', true); } catch (e) { threw = true; }
    if (!threw) throw new Error('unknown assist should throw');
  }],
  ['Assists: reset restores defaults', () => {
    const cfg = A.createAssistConfig({ storage: mockStorage() });
    cfg.toggle('abs', false);
    cfg.toggle('mechanicalFailures', true);
    cfg.reset();
    const s = cfg.getSettings();
    if (s.abs !== true) throw new Error('reset did not restore abs default');
    if (s.mechanicalFailures !== false) throw new Error('reset did not restore mechanicalFailures default');
  }],
  ['Assists: applyTo does not mutate the input state', () => {
    const cfg = A.createAssistConfig({ storage: mockStorage() });
    cfg.toggle('abs', true);
    const sim = baseSim();
    cfg.applyTo(sim);
    if (sim.wheelLockPrevention !== 0) throw new Error('applyTo mutated the input state');
  }],
];
