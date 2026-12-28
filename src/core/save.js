// Drive America — versioned save/persistence abstraction.
// Storage backend is injected; defaults to localStorage where available.
DA.save = (function () {
  "use strict";

  const SCHEMA_VERSION = 1;

  function memoryBackend() {
    const store = new Map();
    return {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); },
    };
  }

  function detectBackend() {
    try {
      if (typeof localStorage !== "undefined" && localStorage) return localStorage;
    } catch (e) { /* storage blocked */ }
    return memoryBackend();
  }

  class SaveSystem {
    constructor(backend) {
      this._backend = backend || detectBackend();
      this._key = "driveamerica.save";
      // Migration table: fromVersion -> migrate(data).
      this._migrations = new Map();
    }

    registerMigration(fromVersion, fn) {
      this._migrations.set(fromVersion, fn);
    }

    save(data) {
      const payload = {
        schema: SCHEMA_VERSION,
        savedAt: Date.now(),
        data: data,
      };
      this._backend.setItem(this._key, JSON.stringify(payload));
      return true;
    }

    load() {
      let raw = this._backend.getItem(this._key);
      if (raw === null || raw === undefined) return null;
      let payload;
      try {
        payload = JSON.parse(raw);
      } catch (e) {
        return { corrupt: true, data: null };
      }
      if (!payload || typeof payload !== "object" || !("schema" in payload)) {
        return { corrupt: true, data: null };
      }
      let version = payload.schema;
      let data = payload.data;
      while (version < SCHEMA_VERSION) {
        const migrate = this._migrations.get(version);
        if (!migrate) break;
        data = migrate(data);
        version += 1;
      }
      if (version !== SCHEMA_VERSION) {
        return { corrupt: true, data: null, reason: "unsupported schema" };
      }
      return { corrupt: false, data: data };
    }

    clear() {
      this._backend.removeItem(this._key);
    }
  }

  return { SaveSystem, SCHEMA_VERSION, memoryBackend, detectBackend };
})();
