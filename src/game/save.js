// DRIVE AMERICA — game/save.js
// Save and persistence abstraction (SPEC §1.4 save/persistence, issue #218). A
// versioned save-state schema that serializes player progress (vehicle selection,
// position, velocity, damage, distance, time) and persists it through a KV backend
// (the persist IndexedDB store, or a mock for tests). Deterministic and round-trippable.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.save = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SAVE_VERSION = 1;
  const SAVE_KEY = 'da.save';

  // Default empty save state.
  function defaultState() {
    return {
      version: SAVE_VERSION,
      vehicleId: null,
      position: [0, 0, 0],
      velocity: [0, 0],
      yaw: 0,
      damage: 0,
      distance: 0,
      playTime: 0,
      seed: null,
    };
  }

  // Capture a save state from a vehicle + progress context.
  function capture(vehicle, extra) {
    extra = extra || {};
    const st = vehicle && vehicle.state ? vehicle.state : {};
    return {
      version: SAVE_VERSION,
      vehicleId: (vehicle && vehicle.spec && vehicle.spec.id) || null,
      position: [st.x || 0, st.y || 0, st.z || 0],
      velocity: [st.vx || 0, st.vz || 0],
      yaw: st.yaw || 0,
      damage: (vehicle && vehicle.damage) || 0,
      distance: extra.distance || 0,
      playTime: extra.playTime || 0,
      seed: extra.seed || null,
    };
  }

  // Validate a loaded save state. Returns a normalized state (falls back to default
  // for missing/invalid fields). Does not throw.
  function normalize(state) {
    const d = defaultState();
    if (!state || typeof state !== 'object') return d;
    return {
      version: SAVE_VERSION,
      vehicleId: typeof state.vehicleId === 'string' ? state.vehicleId : null,
      position: isVec3(state.position) ? state.position.slice() : d.position,
      velocity: isVec2(state.velocity) ? state.velocity.slice() : d.velocity,
      yaw: typeof state.yaw === 'number' && Number.isFinite(state.yaw) ? state.yaw : 0,
      damage: typeof state.damage === 'number' && state.damage >= 0 ? Math.min(state.damage, 1) : 0,
      distance: typeof state.distance === 'number' && state.distance >= 0 ? state.distance : 0,
      playTime: typeof state.playTime === 'number' && state.playTime >= 0 ? state.playTime : 0,
      seed: typeof state.seed === 'string' ? state.seed : null,
    };
  }

  function isVec3(v) { return Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x)); }
  function isVec2(v) { return Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x)); }

  // Serialize a state to a JSON string (with version header).
  function serialize(state) {
    return JSON.stringify(state);
  }

  // Deserialize + validate. Returns normalized state.
  function deserialize(json) {
    if (typeof json !== 'string') return defaultState();
    try { return normalize(JSON.parse(json)); } catch (e) { return defaultState(); }
  }

  // Save state through a KV backend. The backend must implement get(key)/set(key,val)
  // (async or sync). Returns true on success.
  async function save(state, backend) {
    backend = backend || DA.persist;
    const payload = serialize(normalize(state));
    if (!backend || typeof backend.set !== 'function') return false;
    return backend.set(SAVE_KEY, payload);
  }

  // Load state through a KV backend. Returns normalized state (default if none).
  async function load(backend) {
    backend = backend || DA.persist;
    if (!backend || typeof backend.get !== 'function') return defaultState();
    const raw = await backend.get(SAVE_KEY, null);
    return deserialize(raw);
  }

  // Merge a saved state into a running vehicle (apply position/velocity/damage).
  function applyTo(vehicle, state) {
    if (!vehicle || !vehicle.state || !state) return vehicle;
    vehicle.state.x = state.position[0];
    vehicle.state.y = state.position[1];
    vehicle.state.z = state.position[2];
    vehicle.state.vx = state.velocity[0];
    vehicle.state.vz = state.velocity[1];
    vehicle.state.yaw = state.yaw;
    if (vehicle.damage != null) vehicle.damage = state.damage;
    return vehicle;
  }

  return {
    SAVE_VERSION: SAVE_VERSION,
    SAVE_KEY: SAVE_KEY,
    defaultState: defaultState,
    capture: capture,
    normalize: normalize,
    serialize: serialize,
    deserialize: deserialize,
    save: save,
    load: load,
    applyTo: applyTo,
  };
});
