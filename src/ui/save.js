// Drive America — save and resume (task 6.1.8.1).
// Session save (seed, vehicle, position), resume flow, and migration
// safety over the save system (task 1.4.4.1). No cloud persistence;
// browser-native storage only. DOM-free.
DA.ui_save = (function () {
  "use strict";

  // Current session payload schema. Bump when the shape changes; the
  // migration table upgrades older payloads.
  const SESSION_SCHEMA = 2;

  const DEFAULTS = {
    sessionKey: "session",   // key inside the save data payload
    requireVehicle: true,
  };

  // Build a session payload from the current session state.
  // session: { seed, spawn: { position, heading, roadClass }, simTime }
  // vehicle: { id } or null
  function buildSessionPayload(session, vehicle, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const payload = {
      schema: SESSION_SCHEMA,
      seed: session ? session.seed : 0,
      position: session && session.spawn ? session.spawn.position.slice() : [0, 0, 0],
      heading: session && session.spawn ? session.spawn.heading : 0,
      roadClass: session && session.spawn ? session.spawn.roadClass : "local",
      simTime: session && session.simTime != null ? session.simTime : 0,
      vehicleId: vehicle && vehicle.id != null ? vehicle.id : null,
      savedAt: Date.now(),
    };
    return payload;
  }

  // Validate a session payload. Returns { ok, reason, normalized }.
  // Structural problems (missing seed, bad position) are rejected;
  // unknown fields are tolerated for forward migration safety.
  function validateSession(payload, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    if (!payload || typeof payload !== "object") {
      return { ok: false, reason: "not-an-object" };
    }
    if (payload.seed == null || !Number.isFinite(payload.seed) || payload.seed < 0) {
      return { ok: false, reason: "bad-seed" };
    }
    const pos = payload.position;
    if (!Array.isArray(pos) || pos.length < 2 ||
        !Number.isFinite(pos[0]) || !Number.isFinite(pos[2])) {
      return { ok: false, reason: "bad-position" };
    }
    if (payload.vehicleId != null && !Number.isFinite(payload.vehicleId) && typeof payload.vehicleId !== "string") {
      return { ok: false, reason: "bad-vehicle" };
    }
    if (p.requireVehicle && payload.vehicleId == null) {
      return { ok: false, reason: "missing-vehicle" };
    }
    return {
      ok: true,
      reason: null,
      normalized: {
        schema: SESSION_SCHEMA,
        seed: payload.seed >>> 0,
        position: [pos[0], 0, pos[2]],
        heading: Number.isFinite(payload.heading) ? payload.heading : 0,
        roadClass: typeof payload.roadClass === "string" ? payload.roadClass : "local",
        simTime: Number.isFinite(payload.simTime) ? payload.simTime : 0,
        vehicleId: payload.vehicleId,
      },
    };
  }

  // Session migration table: fromSchema -> (payload) => payload.
  // v1 -> v2: added simTime and heading fields with defaults.
  const MIGRATIONS = {
    1: (payload) => {
      const out = Object.assign({}, payload);
      if (out.simTime == null) out.simTime = 0;
      if (out.heading == null) out.heading = 0;
      out.schema = 2;
      return out;
    },
  };

  // Migrate a payload through the migration table. Returns the
  // upgraded payload or null when no migration path exists.
  function migrateSession(payload) {
    if (!payload || typeof payload !== "object") return null;
    let version = payload.schema || 1;
    let data = payload;
    while (version < SESSION_SCHEMA) {
      const migrate = MIGRATIONS[version];
      if (!migrate) return null;
      data = migrate(data);
      version += 1;
    }
    return version === SESSION_SCHEMA ? data : null;
  }

  // Create the save/resume controller.
  // opts: { saveSystem, params, onResume }
  function createSaveManager(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const saveSystem = (opts && opts.saveSystem) || null;
    if (!saveSystem) throw new Error("createSaveManager requires saveSystem");
    const callbacks = {
      onResume: (opts && opts.onResume) || null,
    };

    const state = {
      saved: false,
      lastSavedAt: null,
      resumeCount: 0,
    };

    // Save the current session into the save system. Returns
    // { ok, reason }.
    function save(session, vehicle) {
      const payload = buildSessionPayload(session, vehicle, p);
      const valid = validateSession(payload, p);
      if (!valid.ok) return { ok: false, reason: valid.reason };
      const existing = saveSystem.load();
      const data = (existing && !existing.corrupt && existing.data) ? existing.data : {};
      const sessionData = Object.assign({}, data);
      sessionData[p.sessionKey] = payload;
      try {
        saveSystem.save(sessionData);
      } catch (e) {
        return { ok: false, reason: "save-failed" };
      }
      state.saved = true;
      state.lastSavedAt = payload.savedAt;
      return { ok: true, reason: null };
    }

    // Load the saved session, migrating if needed. Returns
    // { ok, reason, session } where session is the normalized payload.
    function load() {
      let result;
      try {
        result = saveSystem.load();
      } catch (e) {
        return { ok: false, reason: "load-failed", session: null };
      }
      if (!result) return { ok: false, reason: "no-save", session: null };
      if (result.corrupt) return { ok: false, reason: "corrupt", session: null };
      const data = result.data || {};
      const raw = data[p.sessionKey];
      if (!raw) return { ok: false, reason: "no-session", session: null };
      // Migration safety: upgrade older schemas before validating.
      const migrated = migrateSession(raw);
      if (!migrated) return { ok: false, reason: "unsupported-schema", session: null };
      const valid = validateSession(migrated, p);
      if (!valid.ok) return { ok: false, reason: valid.reason, session: null };
      state.resumeCount++;
      return { ok: true, reason: null, session: valid.normalized };
    }

    // Resume flow: load the session and hand it to the callback.
    // Returns the session payload, or null on failure.
    function resume() {
      const result = load();
      if (!result.ok) return null;
      if (callbacks.onResume) callbacks.onResume(result.session);
      return result.session;
    }

    // Clear the saved session (keeps other save data intact).
    function clearSession() {
      let result;
      try {
        result = saveSystem.load();
      } catch (e) {
        return { ok: false, reason: "load-failed" };
      }
      if (!result || result.corrupt || !result.data) {
        state.saved = false;
        return { ok: true, reason: null };
      }
      const data = Object.assign({}, result.data);
      delete data[p.sessionKey];
      try {
        saveSystem.save(data);
      } catch (e) {
        return { ok: false, reason: "save-failed" };
      }
      state.saved = false;
      return { ok: true, reason: null };
    }

    // Has a session been saved?
    function hasSavedSession() {
      const result = load();
      return result.ok;
    }

    return {
      state,
      save,
      load,
      resume,
      clearSession,
      hasSavedSession,
      buildSessionPayload,
      validateSession,
      migrateSession,
    };
  }

  return {
    SESSION_SCHEMA,
    DEFAULTS,
    MIGRATIONS,
    buildSessionPayload,
    validateSession,
    migrateSession,
    createSaveManager,
  };
})();
