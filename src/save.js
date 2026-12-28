// Versioned browser persistence (SPEC §13). Pure helpers + localStorage adapter.
import { sanitizeCalibration, DEFAULT_CALIBRATION, sanitizeKeymap, DEFAULT_KEYMAP } from './input.js';
import { sanitizeHudConfig } from './hudPresets.js';
import { sanitizeBenchmarkProfiles } from './benchmarkProfiles.js';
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
  // HUD preset + per-widget overrides (task 7.1.1.1): see src/hudPresets.js.
  hud: { preset: 'casual', widgets: null },
  // Saved benchmark profiles (task 8.3.2.1): see src/benchmarkProfiles.js.
  benchmarkProfiles: [],
  // Lifetime progress (task 8.2.2.1): distanceMi accumulates banked session
  // distance; topSpeedMph is the all-time max; drives counts drive entries.
  progress: { distanceMi: 0, topSpeedMph: 0, drives: 0, vehiclesDriven: [] },
  inputCalibration: { ...DEFAULT_CALIBRATION },
  // Remappable primary keys (task 7.3 v1): see src/input.js.
  keymap: {
    throttle: [...DEFAULT_KEYMAP.throttle], brake: [...DEFAULT_KEYMAP.brake],
    steerLeft: [...DEFAULT_KEYMAP.steerLeft], steerRight: [...DEFAULT_KEYMAP.steerRight],
    handbrake: [...DEFAULT_KEYMAP.handbrake],
  },
  // Per-device input profiles (task 7.3 remainder): sanitized below on
  // every migrate; literal defaults here mirror sanitize(null).
  deviceProfiles: sanitizeDeviceProfiles(null),
};

function sanitizeVehicleIds(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const id of raw) {
    if (typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,31}$/.test(id) && !out.includes(id)) out.push(id);
    if (out.length >= 32) break;
  }
  return out;
}

// Per-device input profiles (task 7.3 remainder): named snapshots of
// {calibration, keymap} per device slot. Manual save/apply only in v1 —
// no automatic device switching (documented). Active settings remain
// settings.inputCalibration / settings.keymap.
export const DEVICE_PROFILE_SLOTS = ['keyboard', 'gamepad'];
function sanitizeSlotProfile(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return { calibration: sanitizeCalibration(src.calibration), keymap: sanitizeKeymap(src.keymap) };
}
export function sanitizeDeviceProfiles(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return { keyboard: sanitizeSlotProfile(src.keyboard), gamepad: sanitizeSlotProfile(src.gamepad) };
}
// Store copies of the currently active calibration+keymap into a slot.
// Invalid slot: returns sanitized existing profiles unchanged.
export function snapshotDeviceProfile(settings, slot) {
  const out = sanitizeDeviceProfiles(settings && settings.deviceProfiles);
  if (!DEVICE_PROFILE_SLOTS.includes(slot)) return out;
  out[slot] = {
    calibration: sanitizeCalibration(settings.inputCalibration),
    keymap: sanitizeKeymap(settings.keymap),
  };
  return out;
}
// Produce a new settings object with the slot's profile applied as the
// active calibration+keymap. Invalid slot: profiles sanitized, active
// settings untouched. Never mutates the input settings or stored profile.
export function applyDeviceProfile(settings, slot) {
  const profiles = sanitizeDeviceProfiles(settings && settings.deviceProfiles);
  if (!settings || typeof settings !== 'object') return { deviceProfiles: profiles };
  if (!DEVICE_PROFILE_SLOTS.includes(slot)) return { ...settings, deviceProfiles: profiles };
  const p = profiles[slot];
  return {
    ...settings,
    deviceProfiles: profiles,
    inputCalibration: sanitizeCalibration(p.calibration),
    keymap: sanitizeKeymap(p.keymap),
  };
}

export function sanitizeProgress(p) {
  const src = p && typeof p === 'object' ? p : {};
  const num = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? v : d);
  return {
    distanceMi: num(src.distanceMi),
    topSpeedMph: num(src.topSpeedMph),
    drives: Math.floor(num(src.drives)),
    // Garage collection (ADR-010): ids actually driven. Informational
    // only — no vehicle is ever locked behind it.
    vehiclesDriven: sanitizeVehicleIds(src.vehiclesDriven),
  };
}

/**
 * Pure collection step: record a vehicle as driven (idempotent).
 * Invalid ids are a no-op. Returns a new sanitized progress object.
 */
export function progressWithVehicle(progress, vehicleId) {
  const p = sanitizeProgress(progress);
  if (typeof vehicleId !== 'string' || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(vehicleId)) return p;
  if (p.vehiclesDriven.includes(vehicleId)) return p;
  return { ...p, vehiclesDriven: [...p.vehiclesDriven, vehicleId].slice(-32) };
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
    vehiclesDriven: p.vehiclesDriven,
  };
}

export function migrateSave(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS, assists: { ...DEFAULT_SETTINGS.assists }, progress: sanitizeProgress(null), inputCalibration: sanitizeCalibration(null), hud: sanitizeHudConfig(null), benchmarkProfiles: [], keymap: sanitizeKeymap(null), deviceProfiles: sanitizeDeviceProfiles(null) };
  const out = { ...DEFAULT_SETTINGS, ...raw, assists: { ...DEFAULT_SETTINGS.assists, ...(raw.assists || {}) } };
  // v1 -> v2: rename qualityPreset, add minimap/showPerf defaults.
  if (raw.version === 1 && raw.qualityPreset) out.quality = raw.qualityPreset;
  out.version = SAVE_VERSION;
  if (typeof out.seed !== 'number' || !Number.isFinite(out.seed)) out.seed = DEFAULT_SETTINGS.seed;
  if (!['auto', 'high', 'medium', 'low'].includes(out.quality)) out.quality = 'auto';
  if (!['arcade', 'assisted', 'simulation', 'hardcore'].includes(out.simProfile)) out.simProfile = 'assisted';
  if (!['chase', 'hood', 'cinematic'].includes(out.camera)) out.camera = 'chase';
  if (!['clear', 'rain', 'fog', 'storm'].includes(out.weather)) out.weather = 'clear';
  out.timeOfDay = Math.max(0, Math.min(24, Number(out.timeOfDay) || 10.5));
  out.volume = Math.max(0, Math.min(1, Number(out.volume) ?? 0.7));
  out.trafficDensity = Math.max(0, Math.min(1, Number(out.trafficDensity) ?? 0.6));
  out.progress = sanitizeProgress(raw.progress);
  out.inputCalibration = sanitizeCalibration(raw.inputCalibration);
  out.keymap = sanitizeKeymap(raw.keymap);
  out.deviceProfiles = sanitizeDeviceProfiles(raw.deviceProfiles);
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
