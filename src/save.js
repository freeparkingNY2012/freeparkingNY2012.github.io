// Versioned browser persistence (SPEC §13). Pure helpers + localStorage adapter.
import { sanitizeCalibration, DEFAULT_CALIBRATION, sanitizeKeymap } from './input.js';
import { sanitizeHudConfig } from './hudPresets.js';
import { sanitizeBenchmarkProfiles } from './benchmarkProfiles.js';
import { sanitizeProfiles, defaultProfiles, activeProfile } from './inputProfiles.js';
import { sanitizePostFx } from './postfx.js';
import { sanitizePoliceProgress } from './policeOutcomes.js';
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
  camera: 'chase', // chase|hood|cinematic
  timeOfDay: 10.5, // hours
  weather: 'clear', // clear|rain|fog|storm
  units: 'mph',
  muted: false,
  volume: 0.7,
  showPerf: false,
  trafficDensity: 0.6,
  minimap: true,
  // Post-processing prototype (task 5.5.2.1, issue #12): see src/postfx.js.
  postFx: 'off', // off|soft|full
  // HUD preset + per-widget overrides (task 7.1.1.1): see src/hudPresets.js.
  hud: { preset: 'casual', widgets: null },
  // Saved benchmark profiles (task 8.3.2.1): see src/benchmarkProfiles.js.
  benchmarkProfiles: [],
  // Lifetime progress (task 8.2.2.1): distanceMi accumulates banked session
  // distance; topSpeedMph is the all-time max; drives counts drive entries.
  progress: { distanceMi: 0, topSpeedMph: 0, drives: 0 },
  // Police warning/ticket counters persist; active pursuit/cooldown is
  // session-local (Issue #36, src/policeOutcomes.js).
  police: { warnings: 0, tickets: 0, outcomes: 0, lastOutcome: null },
  inputCalibration: { ...DEFAULT_CALIBRATION },
  // Remappable primary keyboard bindings (task 7.3.2.1): see src/input.js.
  keymap: sanitizeKeymap(null),
  // Named input profiles (task 7.3 remainder): active profile mirrors
  // inputCalibration/keymap above; see src/inputProfiles.js.
  inputProfiles: defaultProfiles(null),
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
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS, assists: { ...DEFAULT_SETTINGS.assists }, progress: sanitizeProgress(null), police: sanitizePoliceProgress(null), inputCalibration: sanitizeCalibration(null), keymap: sanitizeKeymap(null), inputProfiles: sanitizeProfiles(null, null), hud: sanitizeHudConfig(null), benchmarkProfiles: [] };
  const out = { ...DEFAULT_SETTINGS, ...raw, assists: { ...DEFAULT_SETTINGS.assists, ...(raw.assists || {}) } };
  // v1 -> v2: rename qualityPreset, add minimap/showPerf defaults.
  if (raw.version === 1 && raw.qualityPreset) out.quality = raw.qualityPreset;
  out.version = SAVE_VERSION;
  if (typeof out.seed !== 'number' || !Number.isFinite(out.seed)) out.seed = DEFAULT_SETTINGS.seed;
  if (!['auto', 'high', 'medium', 'low'].includes(out.quality)) out.quality = 'auto';
  out.postFx = sanitizePostFx(out.postFx);
  if (!['arcade', 'assisted', 'simulation', 'hardcore'].includes(out.simProfile)) out.simProfile = 'assisted';
  if (!['chase', 'hood', 'cinematic'].includes(out.camera)) out.camera = 'chase';
  if (!['clear', 'rain', 'fog', 'storm'].includes(out.weather)) out.weather = 'clear';
  out.timeOfDay = Math.max(0, Math.min(24, Number(out.timeOfDay) || 10.5));
  out.volume = Math.max(0, Math.min(1, Number(out.volume) ?? 0.7));
  out.trafficDensity = Math.max(0, Math.min(1, Number(out.trafficDensity) ?? 0.6));
  out.progress = sanitizeProgress(raw.progress);
  out.police = sanitizePoliceProgress(raw.police);
  out.inputCalibration = sanitizeCalibration(raw.inputCalibration);
  out.keymap = sanitizeKeymap(raw.keymap);
  // Profiles are the source of truth once present; legacy single-set
  // fields above seed the default profile when absent (lossless), and
  // are then re-synced FROM the active profile.
  out.inputProfiles = sanitizeProfiles(raw.inputProfiles, raw);
  const actP = activeProfile(out.inputProfiles);
  out.inputCalibration = sanitizeCalibration(actP.calibration);
  out.keymap = sanitizeKeymap(actP.keymap);
  out.hud = sanitizeHudConfig(raw.hud);
  out.benchmarkProfiles = sanitizeBenchmarkProfiles(raw.benchmarkProfiles);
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
