// Versioned browser persistence (SPEC §13). Pure helpers + localStorage adapter.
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
};

export function migrateSave(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS, assists: { ...DEFAULT_SETTINGS.assists } };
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
