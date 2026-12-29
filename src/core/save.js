/**
 * Versioned save data manager with safe migration.
 * Requirements: SPEC §13 (Save data and persistence) — settings, input profiles,
 * selected vehicles, world seeds, progress, garage, benchmark profiles, prefs.
 * Pure DOM-free: storage backend is injected (defaults to a guarded localStorage).
 */

const CURRENT_SCHEMA = 1;

const DEFAULT_DATA = {
  schemaVersion: CURRENT_SCHEMA,
  settings: {},
  inputProfiles: {},
  selectedVehicleId: null,
  worldSeed: null,
  progress: {},
  garage: {},
  benchmarkProfiles: {},
  preferences: {},
};

function safeLocalStorage() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
  } catch (_) { /* access can throw in some sandboxes */ }
  return null;
}

export class SaveManager {
  constructor({ storage = safeLocalStorage(), key = 'drive-america.save' } = {}) {
    this.storage = storage;
    this.key = key;
  }

  /**
   * Apply schema migrations forward. Each migration is a pure transform.
   */
  migrate(data) {
    let d = { ...DEFAULT_DATA, ...(data || {}) };
    let v = d.schemaVersion || 0;
    if (v < 1) {
      d.settings = d.settings || {};
      d.inputProfiles = d.inputProfiles || {};
      v = 1;
    }
    // Future migrations append here with monotonic version bumps.
    d.schemaVersion = CURRENT_SCHEMA;
    return d;
  }

  load() {
    if (!this.storage) return { ...DEFAULT_DATA };
    try {
      const raw = this.storage.getItem(this.key);
      if (!raw) return { ...DEFAULT_DATA };
      return this.migrate(JSON.parse(raw));
    } catch (_) {
      return { ...DEFAULT_DATA };
    }
  }

  save(data) {
    const normalized = this.migrate(data);
    if (!this.storage) return normalized;
    try {
      this.storage.setItem(this.key, JSON.stringify(normalized));
    } catch (_) { /* quota or disabled */ }
    return normalized;
  }

  patch(partial) {
    const current = this.load();
    return this.save({ ...current, ...partial });
  }
}
