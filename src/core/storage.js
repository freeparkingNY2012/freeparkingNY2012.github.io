// Versioned browser-native persistence with safe migration & fallback.

export const SAVE_VERSION = 1;
const STORAGE_KEY = 'drive_america_save_v1';

export function getDefaultSave() {
  return {
    version: SAVE_VERSION,
    worldSeed: 20261228,
    selectedVehicleId: 'muscle_gt',
    hudPreset: 'driving',
    simProfile: 'assisted',
    qualityTier: 'medium',
    weather: 'clear',
    timeOfDay: 14.5,
    cameraMode: 0,
    audioEnabled: true,
    audioVolume: 0.65,
    units: 'imperial',
    input: {
      steeringSensitivity: 1.0,
      deadzone: 0.08,
      autoShift: true,
      touchControls: 'auto',
    },
    assists: {
      abs: true,
      tc: true,
      esc: true,
      steeringAssist: 0.35,
    },
    benchmark: null,
    stats: {
      totalDistanceMeters: 0,
      topSpeedMps: 0,
    },
  };
}

export function migrateSave(raw) {
  const base = getDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    version: SAVE_VERSION,
    input: { ...base.input, ...(raw.input || {}) },
    assists: { ...base.assists, ...(raw.assists || {}) },
    stats: { ...base.stats, ...(raw.stats || {}) },
  };
}

export function loadSave(storage = null) {
  try {
    const s = storage || (typeof window !== 'undefined' ? window.localStorage : null);
    if (!s) return getDefaultSave();
    const str = s.getItem(STORAGE_KEY);
    if (!str) return getDefaultSave();
    return migrateSave(JSON.parse(str));
  } catch {
    return getDefaultSave();
  }
}

export function writeSave(data, storage = null) {
  try {
    const s = storage || (typeof window !== 'undefined' ? window.localStorage : null);
    if (!s) return false;
    s.setItem(STORAGE_KEY, JSON.stringify({ ...data, version: SAVE_VERSION }));
    return true;
  } catch {
    return false;
  }
}
