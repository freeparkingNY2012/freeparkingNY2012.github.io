// Per-device/per-player input profiles (task 7.3 remainder, issue #254).
// Pure module — no three.js, no DOM. A profile bundles one calibration
// set + one keymap (the shipped sanitizers in src/input.js own the
// per-field rules). Profiles are loaded/saved by src/save.js, which
// imports this module one-way; legacy single-set settings
// (inputCalibration/keymap) seed the default profile losslessly and are
// kept in sync from the active profile on every migration.
import { sanitizeCalibration, sanitizeKeymap } from './input.js';

export const MAX_INPUT_PROFILES = 6;
const ID_RE = /^[A-Za-z0-9_-]{1,24}$/;

const cleanName = (raw, fallback) => {
  const n = typeof raw === 'string' ? raw.trim().slice(0, 32) : '';
  return n || fallback;
};

export function sanitizeOneProfile(raw, fallbackName) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    id: typeof src.id === 'string' && ID_RE.test(src.id) ? src.id : null,
    name: cleanName(src.name, fallbackName),
    calibration: sanitizeCalibration(src.calibration),
    keymap: sanitizeKeymap(src.keymap),
  };
}

// Default single-profile state, optionally seeded from legacy settings
// ({ inputCalibration, keymap }) so pre-profile saves migrate losslessly.
export function defaultProfiles(legacy) {
  const src = legacy && typeof legacy === 'object' ? legacy : {};
  return {
    activeId: 'default',
    profiles: [{
      id: 'default',
      name: 'Default',
      calibration: sanitizeCalibration(src.inputCalibration),
      keymap: sanitizeKeymap(src.keymap),
    }],
  };
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

/**
 * Sanitize untrusted profile state. `legacy` (old settings shape) seeds
 * the default profile when no valid profiles are present.
 */
export function sanitizeProfiles(raw, legacy) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const list = Array.isArray(src.profiles) ? src.profiles : [];
  const seen = new Set();
  const profiles = [];
  for (const item of list) {
    if (profiles.length >= MAX_INPUT_PROFILES) break;
    const p = sanitizeOneProfile(item, `Profile ${profiles.length + 1}`);
    if (!p.id || seen.has(p.id)) continue; // invalid or duplicate id dropped
    seen.add(p.id);
    profiles.push(p);
  }
  if (!profiles.length) return defaultProfiles(legacy);
  const activeId = profiles.some(p => p.id === src.activeId) ? src.activeId : profiles[0].id;
  return { activeId, profiles };
}

export function profileById(state, id) {
  const s = sanitizeProfiles(state);
  return s.profiles.find(p => p.id === id) || null;
}

export function activeProfile(state) {
  const s = sanitizeProfiles(state);
  return s.profiles.find(p => p.id === s.activeId) || s.profiles[0];
}

// Insert or replace a profile (matched by id). A new id at the cap is
// rejected (state returned as a sanitized clone). Does not change the
// active profile — call setActiveProfile explicitly. Input never mutated.
export function upsertProfile(state, profile) {
  const s = sanitizeProfiles(state);
  const p = sanitizeOneProfile(profile, `Profile ${s.profiles.length + 1}`);
  if (!p.id) return cloneState(s);
  const idx = s.profiles.findIndex(x => x.id === p.id);
  if (idx >= 0) s.profiles[idx] = p;
  else {
    if (s.profiles.length >= MAX_INPUT_PROFILES) return cloneState(s);
    s.profiles.push(p);
  }
  return s;
}

export function setActiveProfile(state, id) {
  const s = sanitizeProfiles(state);
  if (s.profiles.some(p => p.id === id)) s.activeId = id;
  return s;
}

// Remove a profile. The last remaining profile cannot be removed;
// removing the active one falls back to the first remaining profile.
export function removeProfile(state, id) {
  const s = sanitizeProfiles(state);
  if (s.profiles.length <= 1) return cloneState(s);
  s.profiles = s.profiles.filter(p => p.id !== id);
  if (!s.profiles.some(p => p.id === s.activeId)) s.activeId = s.profiles[0].id;
  return s;
}
