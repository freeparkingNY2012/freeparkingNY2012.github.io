// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
// Versioned save schema + migration (Task 2.4.x, SPEC §13). Pure core; storage injected.

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'drive-america-save-v1';

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    settings: {
      quality: 'high', // low|medium|high|ultra|custom
      renderScale: 1.0,
      adaptiveResolution: true,
      shadows: true,
      shadowSize: 2048,
      vegetation: 1.0,
      traffic: 1.0,
      rainParticles: true,
      hudPreset: 'casual',
      camera: 'chase',
      volume: 0.7,
      muted: false,
      timeOfDay: 10.5, // hours
      autoTime: false,
      weather: 'clear', // clear|rain
      simProfile: 'assisted', // arcade|assisted|simulation|hardcore
      assists: { abs: true, tc: true, esc: true, steeringAssist: true, autoTrans: true },
      damage: true,
    },
    input: {
      bindings: {
        throttle: 'KeyW',
        brake: 'KeyS',
        steerLeft: 'KeyA',
        steerRight: 'KeyD',
        handbrake: 'Space',
        shiftUp: 'KeyE',
        shiftDown: 'KeyQ',
        headlights: 'KeyL',
        camera: 'KeyC',
        pause: 'Escape',
        horn: 'KeyH',
      },
      gamepad: { deadzone: 0.12, sensitivity: 1.0, rumble: true, invertY: false },
    },
    vehicleId: 'mustang-gt',
    world: { seed: 'route66', tod: null },
    benchmark: null, // {at, medianMs, p95Ms, fps, recommended, rawNote}
    progress: { drives: 0, topSpeedKph: 0, totalDistanceKm: 0 },
  };
}

function isObj(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}

function deepMerge(base, over) {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) {
    if (isObj(base[k]) && isObj(over[k])) out[k] = deepMerge(base[k], over[k]);
    else if (over[k] !== undefined) out[k] = over[k];
  }
  return out;
}

// Stepwise migrations: MIGRATIONS[v] upgrades a v-save to v+1. Add steps as versions grow.
const MIGRATIONS = {
  // (none needed yet — v1 is the first schema; corrupt/foreign data falls back to defaults)
};

export function migrateSave(raw) {
  if (!isObj(raw)) return defaultSave();
  let s = raw;
  let guard = 0;
  while (isObj(s) && typeof s.version === 'number' && s.version < SAVE_VERSION && guard++ < 10) {
    const step = MIGRATIONS[s.version];
    if (!step) break;
    s = step(s);
  }
  if (!isObj(s) || s.version !== SAVE_VERSION) {
    // Foreign/future/corrupt version: keep known fields via defaults merge rather than crash.
    const d = defaultSave();
    return deepMerge(d, isObj(s) ? s : {});
  }
  return deepMerge(defaultSave(), s);
}

export class SaveStore {
  // storage: {getItem,setItem,removeItem} like localStorage, or null for memory-only.
  constructor(storage) {
    this.storage = storage || null;
    this.memory = null;
    this.data = defaultSave();
  }
  load() {
    try {
      const rawText = this.storage ? this.storage.getItem(SAVE_KEY) : this.memory;
      if (!rawText) { this.data = defaultSave(); return this.data; }
      this.data = migrateSave(JSON.parse(rawText));
    } catch (e) {
      this.data = defaultSave(); // corrupt save must never crash the game
    }
    return this.data;
  }
  save() {
    this.data.version = SAVE_VERSION;
    try {
      const text = JSON.stringify(this.data);
      if (this.storage) this.storage.setItem(SAVE_KEY, text);
      else this.memory = text;
    } catch (e) {
      /* storage unavailable (private mode etc.) — game continues in-memory */
    }
  }
  reset() {
    this.data = defaultSave();
    this.save();
    return this.data;
  }
}
