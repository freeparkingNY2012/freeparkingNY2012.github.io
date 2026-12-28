// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Versioned localStorage save/load with safe in-memory fallback.
 */

const STORAGE_KEY = 'drive_america_save_v1';
const SCHEMA_VERSION = 1;

const DEFAULT_SAVE = {
  version: SCHEMA_VERSION,
  seed: 'USA-INTERSTATE-95',
  vehicleId: 'sedan-gt',
  hudPreset: 'driving',
  quality: 'medium',
  cameraMode: 'chase',
  units: 'mph',
  timeOfDay: 'day',
  assists: {
    abs: true,
    tcs: true,
    autoGearbox: true,
  },
  input: {
    steerDeadzone: 0.06,
    steerSensitivity: 1.0,
  },
};

export function createStorage(adapter) {
  const mem = new Map();
  const backing = adapter ?? (() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    } catch {
      // fall through to memory
    }
    return {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
    };
  })();

  function load() {
    try {
      const raw = backing.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return structuredClone(DEFAULT_SAVE);
      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        version: SCHEMA_VERSION,
        assists: { ...DEFAULT_SAVE.assists, ...(parsed.assists || {}) },
        input: { ...DEFAULT_SAVE.input, ...(parsed.input || {}) },
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  function save(data) {
    try {
      const payload = { ...data, version: SCHEMA_VERSION };
      backing.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  function reset() {
    try {
      backing.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    return structuredClone(DEFAULT_SAVE);
  }

  return { load, save, reset, DEFAULT_SAVE };
}
