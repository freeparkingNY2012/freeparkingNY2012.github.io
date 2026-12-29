// Versioned browser persistence (SPEC §13). Pure helpers + localStorage adapter.
import { sanitizeCalibration, DEFAULT_CALIBRATION, sanitizeWheelProfile, DEFAULT_WHEEL_PROFILE, sanitizeKeyBindings, DEFAULT_KEY_BINDINGS, sanitizeDeviceProfiles } from './input.js';
import { sanitizeBenchmarkProfiles } from './perf.js';
export const SAVE_KEY = 'drive-america-save';
export const SAVE_VERSION = 2;

export const DEFAULT_SETTINGS = {
  version: SAVE_VERSION,
  vehicleId: 'daily-awn',
  seed: 20120704,
  quality: 'auto', // auto|high|medium|low
  targetFps: 60,
  simProfile: 'assisted', // arcade|assisted|simulation|hardcore
  assists: { abs: true, tcs: true, stability: true },
  manualShift: false,
  camera: 'chase', // chase|hood|cockpit|cinematic
  timeOfDay: 10.5, // hours
  weather: 'clear', // clear|rain|fog|storm
  units: 'mph',
  muted: false,
  volume: 0.7,
  showPerf: false,
  trafficDensity: 0.6,
  minimap: true,
  // Lifetime progress (task 8.2.2.1): distanceMi accumulates banked session
  // distance; topSpeedMph is the all-time max; drives counts drive entries.
  progress: { distanceMi: 0, topSpeedMph: 0, drives: 0 },
  inputCalibration: { ...DEFAULT_CALIBRATION },
  wheelProfile: { ...DEFAULT_WHEEL_PROFILE },
  benchmarkProfiles: { low: null, medium: null, high: null },
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
  deviceProfiles: {},
};

export function sanitizeProgress(p) {
  const src = p && typeof p === 'object' ? p : {};
  const num = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? v : d);
  return {
    distanceMi: num(src.distanceMi),
    topSpeedMph: num(src.topSpeedMph),
    drives: Math.floor(num(src.drives)),
  };
}

/**
 * Pure banking step: fold one session segment into lifetime progress.
 * segmentMi is miles driven since last bank (caller converts metres).
 */
export function bankProgress(progress, segmentMi, sessionTopSpeedMph) {
  const p = sanitizeProgress(progress);
  const addMi = Number.isFinite(segmentMi) && segmentMi > 0 ? segmentMi : 0;
  const top = Number.isFinite(sessionTopSpeedMph) && sessionTopSpeedMph > 0 ? sessionTopSpeedMph : 0;
  return {
    distanceMi: p.distanceMi + addMi,
    topSpeedMph: Math.max(p.topSpeedMph, top),
    drives: p.drives,
  };
}

export function migrateSave(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {
    ...DEFAULT_SETTINGS,
    ...src,
    assists: { ...DEFAULT_SETTINGS.assists, ...(src.assists && typeof src.assists === 'object' ? src.assists : {}) },
    progress: sanitizeProgress(src.progress),
    inputCalibration: sanitizeCalibration(src.inputCalibration),
    wheelProfile: sanitizeWheelProfile(src.wheelProfile),
    benchmarkProfiles: sanitizeBenchmarkProfiles(src.benchmarkProfiles),
    keyBindings: sanitizeKeyBindings(src.keyBindings),
    deviceProfiles: sanitizeDeviceProfiles(src.deviceProfiles),
  };
  // v1 -> v2: rename qualityPreset, add minimap/showPerf defaults.
  if (src.version === 1 && src.qualityPreset) out.quality = src.qualityPreset;
  out.version = SAVE_VERSION;
  if (typeof out.seed !== 'number' || !Number.isFinite(out.seed)) out.seed = DEFAULT_SETTINGS.seed;
  if (!['auto', 'high', 'medium', 'low'].includes(out.quality)) out.quality = 'auto';
  if (!['arcade', 'assisted', 'simulation', 'hardcore'].includes(out.simProfile)) out.simProfile = 'assisted';
  if (!['chase', 'hood', 'cockpit', 'cinematic'].includes(out.camera)) out.camera = 'chase';
  if (!['clear', 'rain', 'fog', 'storm'].includes(out.weather)) out.weather = 'clear';
  const numberOr = (value, fallback) => {
    if (value === null || value === undefined || value === '') return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };
  // Preserve valid zeroes (especially midnight) and reject NaN/Infinity rather
  // than allowing them into localStorage as null or non-finite game state.
  out.timeOfDay = Math.max(0, Math.min(24, numberOr(out.timeOfDay, DEFAULT_SETTINGS.timeOfDay)));
  out.volume = Math.max(0, Math.min(1, numberOr(out.volume, DEFAULT_SETTINGS.volume)));
  out.trafficDensity = Math.max(0, Math.min(1, numberOr(out.trafficDensity, DEFAULT_SETTINGS.trafficDensity)));
  return out;
}

export function loadSave(storage) {
  try {
    const s = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!s) return migrateSave(null);
    const raw = s.getItem(SAVE_KEY);
    return migrateSave(raw ? JSON.parse(raw) : null);
  } catch { return migrateSave(null); }
}

export function persistSave(settings, storage) {
  try {
    const s = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!s) return false;
    s.setItem(SAVE_KEY, JSON.stringify(migrateSave(settings)));
    return true;
  } catch { return false; }
}

// Sim-depth profiles (SPEC §10): one coherent model, different assists.
export function profileAssists(profile) {
  switch (profile) {
    case 'arcade': return { abs: true, tcs: true, stability: true, autoShift: true, steerAssist: 0.6 };
    case 'simulation': return { abs: true, tcs: false, stability: false, autoShift: true, steerAssist: 0.15 };
    case 'hardcore': return { abs: false, tcs: false, stability: false, autoShift: false, steerAssist: 0 };
    case 'assisted': default: return { abs: true, tcs: true, stability: true, autoShift: true, steerAssist: 0.35 };
  }
}

// One-click settings presets (task 8.1.2.1, UX-001/UX-002): coherent bundles
// of existing shipped settings only. Unknown preset ids return a sanitised copy.
export const SETTING_PRESETS = {
  arcade: {
    label: 'Arcade',
    simProfile: 'arcade',
    assists: { abs: true, tcs: true, stability: true },
    manualShift: false,
    quality: 'auto',
    targetFps: 60,
    trafficDensity: 0.45,
    weather: 'clear',
    timeOfDay: 11.0,
  },
  cruise: {
    label: 'Cruise',
    simProfile: 'assisted',
    assists: { abs: true, tcs: true, stability: true },
    manualShift: false,
    quality: 'auto',
    targetFps: 60,
    trafficDensity: 0.6,
    weather: 'clear',
    timeOfDay: 10.5,
  },
  simulation: {
    label: 'Simulation',
    simProfile: 'simulation',
    assists: { abs: true, tcs: false, stability: false },
    manualShift: true,
    quality: 'high',
    targetFps: 60,
    trafficDensity: 0.75,
    weather: 'clear',
    timeOfDay: 14.0,
  },
  hardcore: {
    label: 'Hardcore',
    simProfile: 'hardcore',
    assists: { abs: false, tcs: false, stability: false },
    manualShift: true,
    quality: 'high',
    targetFps: 60,
    trafficDensity: 0.85,
    weather: 'clear',
    timeOfDay: 16.5,
  },
  lowspec: {
    label: 'Low-spec',
    simProfile: 'assisted',
    assists: { abs: true, tcs: true, stability: true },
    manualShift: false,
    quality: 'low',
    targetFps: 30,
    trafficDensity: 0.25,
    weather: 'clear',
    timeOfDay: 12.0,
  },
  storm: {
    label: 'Storm drive',
    simProfile: 'assisted',
    assists: { abs: true, tcs: true, stability: true },
    manualShift: false,
    quality: 'medium',
    targetFps: 60,
    trafficDensity: 0.5,
    weather: 'storm',
    timeOfDay: 19.5,
  },
};

export function applyPreset(settings, presetId) {
  const base = migrateSave(settings);
  const preset = presetId && typeof presetId === 'string' ? SETTING_PRESETS[presetId] : null;
  if (!preset) return base;
  const { label: _label, ...fields } = preset;
  return migrateSave({
    ...base,
    ...fields,
    assists: { ...base.assists, ...(fields.assists || {}) },
  });
}

// Garage collection / unlocks (task 8.2.2.1 remainder, SAV-002).
// Derived deterministically from lifetime progress so reset-save stays
// consistent and there is no duplicate state to drift.
export const VEHICLE_UNLOCK_RULES = {
  'daily-awn': { minDrives: 0, minDistanceMi: 0, minTopSpeedMph: 0, label: 'Starter' },
  'hot-hatch': { minDrives: 0, minDistanceMi: 0, minTopSpeedMph: 0, label: 'Starter' },
  'muscle-rwd': { minDrives: 1, minDistanceMi: 2, minTopSpeedMph: 0, label: '1 drive or 2 mi' },
  'patrol-suv': { minDrives: 0, minDistanceMi: 5, minTopSpeedMph: 80, label: '5 mi or 80 mph top speed' },
  'supercar-rwd': { minDrives: 0, minDistanceMi: 15, minTopSpeedMph: 110, label: '15 mi or 110 mph top speed' },
};

export function isVehicleUnlocked(vehicleId, progress) {
  const rule = VEHICLE_UNLOCK_RULES[vehicleId];
  if (!rule) return false;
  if (rule.minDrives === 0 && rule.minDistanceMi === 0 && rule.minTopSpeedMph === 0) return true;
  const p = sanitizeProgress(progress);
  if (rule.minDrives > 0 && p.drives >= rule.minDrives) return true;
  if (rule.minDistanceMi > 0 && p.distanceMi >= rule.minDistanceMi) return true;
  if (rule.minTopSpeedMph > 0 && p.topSpeedMph >= rule.minTopSpeedMph) return true;
  return false;
}

export function unlockedVehicleIds(progress) {
  return Object.keys(VEHICLE_UNLOCK_RULES).filter((id) => isVehicleUnlocked(id, progress));
}

export function unlockRequirementText(vehicleId) {
  const rule = VEHICLE_UNLOCK_RULES[vehicleId];
  return rule ? rule.label : 'Unknown vehicle';
}
