// Unified input: keyboard + gamepad + touch buttons (SPEC §8).
// True torque force-feedback is NOT claimed: browser Gamepad API vibration
// is rumble only; we expose an adapter hook (setRumble) and document that.

// ---------- calibration helpers (task 7.3.1.1) ----------
// Defaults reproduce the pre-calibration feel exactly: steer dead-zone 0.14
// (the old hard threshold, now rescaled), pedal dead-zone 0, expo 1.
export const DEFAULT_CALIBRATION = { steerDeadzone: 0.14, steerExpo: 1.0, pedalDeadzone: 0.0, pedalExpo: 1.0 };
const clampNum = (v, lo, hi, dflt) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);
export function sanitizeCalibration(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    steerDeadzone: clampNum(src.steerDeadzone, 0, 0.4, DEFAULT_CALIBRATION.steerDeadzone),
    steerExpo: clampNum(src.steerExpo, 0.5, 2.5, DEFAULT_CALIBRATION.steerExpo),
    pedalDeadzone: clampNum(src.pedalDeadzone, 0, 0.3, DEFAULT_CALIBRATION.pedalDeadzone),
    pedalExpo: clampNum(src.pedalExpo, 0.5, 2.5, DEFAULT_CALIBRATION.pedalExpo),
  };
}
// Symmetric dead-zone with rescaling: |v|<=dz -> 0, full deflection -> ±1.
export function applyDeadzone(v, dz) {
  const d = clampNum(dz, 0, 0.95, 0);
  const x = Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  const a = Math.abs(x);
  if (a <= d) return 0;
  return Math.sign(x) * (a - d) / (1 - d);
}
// Sign-preserving response curve: expo>1 softens the middle, <1 sharpens it.
export function applyCurve(v, expo) {
  const e = clampNum(expo, 0.1, 4, 1);
  const x = Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  return Math.sign(x) * Math.pow(Math.abs(x), e);
}
export function calibrateSteer(v, cal) {
  const c = sanitizeCalibration(cal);
  return applyCurve(applyDeadzone(v, c.steerDeadzone), c.steerExpo);
}
export function calibratePedal(v, cal) {
  const c = sanitizeCalibration(cal);
  const x = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  return applyCurve(applyDeadzone(x, c.pedalDeadzone), c.pedalExpo);
}

// ---------- primary keyboard bindings (task 7.3 key remapping v1) ----------
// Each action has up to three KeyboardEvent.code values. The first is the
// primary binding shown by the settings UI; later entries are alternates.
// Reverse (KeyR) and shift (KeyE/KeyQ) deliberately remain fixed in v1.
export const KEYMAP_ACTIONS = Object.freeze(['throttle', 'brake', 'steerLeft', 'steerRight', 'handbrake']);
export const KEYMAP_ACTION_LABELS = Object.freeze({
  throttle: 'Throttle', brake: 'Brake / reverse', steerLeft: 'Steer left',
  steerRight: 'Steer right', handbrake: 'Handbrake',
});
export const DEFAULT_KEYMAP = Object.freeze({
  throttle: Object.freeze(['KeyW', 'ArrowUp']),
  brake: Object.freeze(['KeyS', 'ArrowDown']),
  steerLeft: Object.freeze(['KeyA', 'ArrowLeft']),
  steerRight: Object.freeze(['KeyD', 'ArrowRight']),
  handbrake: Object.freeze(['Space']),
});

// KeyboardEvent.code is deliberately validated without relying on a DOM, so
// save migration and unit tests remain pure Node code. These are the named
// codes plus the regular Key/Digit/Numpad/F-code families below.
const NAMED_KEY_CODES = new Set([
  'Space', 'Enter', 'Escape', 'Tab', 'Backspace', 'Delete', 'Insert', 'Home', 'End',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'PageUp', 'PageDown', 'CapsLock', 'ScrollLock', 'Pause', 'PrintScreen', 'ContextMenu',
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
  'MetaLeft', 'MetaRight', 'OSLeft', 'OSRight', 'AltGraph', 'Dead',
  'BrowserBack', 'BrowserForward', 'BrowserRefresh', 'BrowserStop', 'BrowserSearch',
  'BrowserFavorites', 'BrowserHome', 'MediaPlayPause', 'MediaStop', 'MediaTrackNext',
  'MediaTrackPrevious', 'AudioVolumeMute', 'AudioVolumeDown', 'AudioVolumeUp',
  'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote',
  'Comma', 'Period', 'Slash', 'Backquote',
]);
export function isValidKeyCode(code) {
  if (typeof code !== 'string') return false;
  if (NAMED_KEY_CODES.has(code)) return true;
  if (/^Key[A-Z]$/.test(code) || /^Digit[0-9]$/.test(code)) return true;
  if (/^Numpad(?:[0-9]|Add|Subtract|Multiply|Divide|Decimal|Enter|Equal|Comma|Backspace|Clear)$/.test(code)) return true;
  if (/^F(?:[1-9]|1[0-9]|2[0-4])$/.test(code)) return true;
  return false;
}
const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
// A save can claim several defaults before a later action is sanitized. Keep a
// deterministic pool for that case; it is only a last-resort fallback.
const KEY_CODE_POOL = [
  ...Object.values(DEFAULT_KEYMAP).flat(),
  ...Array.from({ length: 26 }, (_, i) => `Key${String.fromCharCode(65 + i)}`),
  ...Array.from({ length: 10 }, (_, i) => `Digit${i}`),
  ...Array.from({ length: 24 }, (_, i) => `F${i + 1}`),
  ...NAMED_KEY_CODES,
];

function takeAvailable(candidates, claimed) {
  const result = [], seen = new Set();
  for (const code of candidates) {
    if (!isValidKeyCode(code) || claimed.has(code) || seen.has(code)) continue;
    result.push(code); seen.add(code); claimed.add(code);
    if (result.length === 3) break;
  }
  return result;
}

// Sanitize in action order. A code claimed by an earlier action is not reused
// by a later one. Missing/malformed actions and lists with no usable entries
// fall back to that action's defaults, without stealing an earlier claim.
export function sanitizeKeymap(raw) {
  const src = isRecord(raw) ? raw : {};
  const claimed = new Set(), out = {};
  for (const action of KEYMAP_ACTIONS) {
    const supplied = hasOwn(src, action) && Array.isArray(src[action]) ? src[action] : null;
    const usable = supplied && supplied.some(isValidKeyCode) ? supplied : null;
    let accepted = usable ? takeAvailable(usable, claimed) : [];
    if (!accepted.length) accepted = takeAvailable(DEFAULT_KEYMAP[action], claimed);
    if (!accepted.length) {
      // Defaults may already have been claimed by an earlier action. Pick any
      // remaining valid code rather than reintroducing a hidden conflict.
      accepted = takeAvailable(KEY_CODE_POOL, claimed);
    }
    out[action] = accepted;
  }
  return out;
}

// Supports both historical signatures:
// rebindPrimary(map, action, code) and rebindPrimary(action, code, map).
export function rebindPrimary(first, second, third) {
  const legacyOrder = typeof first === 'string';
  const action = legacyOrder ? first : second;
  const code = legacyOrder ? second : third;
  const raw = legacyOrder ? third : first;
  const current = sanitizeKeymap(raw);
  if (!KEYMAP_ACTIONS.includes(action) || !isValidKeyCode(code)) return current;
  const next = {};
  for (const name of KEYMAP_ACTIONS) next[name] = current[name].filter((key) => key !== code);
  next[action] = [code, ...next[action]].slice(0, 3);
  // If removing a conflict emptied another action, use an unclaimed default
  // where possible. Never reintroduce the code just assigned to its target.
  const claimed = new Set(KEYMAP_ACTIONS.flatMap((name) => next[name]));
  for (const name of KEYMAP_ACTIONS) {
    if (next[name].length) continue;
    const fallback = KEY_CODE_POOL.find((key) => key !== code && !claimed.has(key));
    if (fallback) { next[name] = [fallback]; claimed.add(fallback); }
  }
  return sanitizeKeymap(next);
}

const KEY_LABELS = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Space: 'Space', Escape: 'Esc', Enter: 'Enter', Backspace: 'Backspace',
  Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End',
  PageUp: 'Page Up', PageDown: 'Page Down', Tab: 'Tab', CapsLock: 'Caps Lock',
  ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl',
  ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt',
  MetaLeft: 'Left Meta', MetaRight: 'Right Meta',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`',
};
export function keyLabel(code) {
  if (!isValidKeyCode(code)) return '—';
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^Numpad[0-9]$/.test(code)) return `Num ${code.slice(6)}`;
  if (/^Numpad/.test(code)) return code.slice(6).replace(/([a-z])([A-Z])/g, '$1 $2');
  return code;
}

export class InputState {
  constructor(keymap = null) {
    this.keys = new Set();
    this.touch = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.padSteer = 0; this.padThrottle = 0; this.padBrake = 0;
    this.shiftUpPressed = false; this.shiftDownPressed = false;
    this._lastShiftUp = false; this._lastShiftDown = false;
    // Legacy/manual handbrake state remains supported; keyboard, touch, and
    // gamepad sources are kept separate so releasing one cannot release another.
    this.handbrake = false; this.padHandbrake = false;
    this._attached = false;
    this.calibration = sanitizeCalibration(null);
    this.keymap = sanitizeKeymap(keymap);
    this._keyShiftUpEdge = false; this._keyShiftDownEdge = false;
  }
  setCalibration(cal) { this.calibration = sanitizeCalibration(cal); return this.calibration; }
  setKeymap(keymap) {
    this.keymap = sanitizeKeymap(keymap);
    // Do not leave a key held from the old mapping after a settings change.
    this.keys.clear();
    this.handbrake = false;
    this.padHandbrake = false;
    return this.keymap;
  }
  keyHeld(action) {
    const bindings = this.keymap && this.keymap[action];
    return Array.isArray(bindings) && bindings.some((code) => this.keys.has(code));
  }
  _actionHeld(action) { return this.keyHeld(action); }
  isBoundCode(code) {
    return !!this.keymap && KEYMAP_ACTIONS.some((action) => Array.isArray(this.keymap[action]) && this.keymap[action].includes(code));
  }
  attach(el) {
    if (this._attached || typeof window === 'undefined') return;
    this._attached = true;
    const target = el || window;
    target.addEventListener('keydown', (e) => {
      if (this.isBoundCode(e.code) && typeof e.preventDefault === 'function') e.preventDefault();
      this.keys.add(e.code);
    });
    target.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.handbrake = false; this.padHandbrake = false; });
  }
  pollGamepad() {
    this.padSteer = 0; this.padThrottle = 0; this.padBrake = 0;
    this.shiftUpPressed = false; this.shiftDownPressed = false; this.padHandbrake = false;
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    let pad = null;
    for (const p of pads) if (p && p.connected) { pad = p; break; }
    if (!pad) return null;
    const ax = pad.axes && pad.axes[0] ? pad.axes[0] : 0;
    this.padSteer = Math.max(-1, Math.min(1, Number.isFinite(ax) ? ax : 0)); // raw; snapshot calibrates
    this.padThrottle = pad.buttons[7] ? pad.buttons[7].value : 0;
    this.padBrake = pad.buttons[6] ? pad.buttons[6].value : 0;
    const up = !!(pad.buttons[5] && pad.buttons[5].pressed);
    const dn = !!(pad.buttons[4] && pad.buttons[4].pressed);
    this.shiftUpPressed = up && !this._lastShiftUp;
    this.shiftDownPressed = dn && !this._lastShiftDown;
    this._lastShiftUp = up; this._lastShiftDown = dn;
    this.padHandbrake = !!(pad.buttons[0] && pad.buttons[0].pressed);
    return pad;
  }
  // Rumble adapter (feedback != torque FFB). Safe no-op where unsupported.
  setRumble(pad, intensity) {
    try {
      if (pad && pad.vibrationActuator && pad.vibrationActuator.playEffect) {
        pad.vibrationActuator.playEffect('dual-rumble', {
          duration: 120, strongMagnitude: Math.min(1, intensity), weakMagnitude: Math.min(1, intensity * 0.6),
        });
      }
    } catch { /* unsupported */ }
  }
  snapshot() {
    const cal = this.calibration || DEFAULT_CALIBRATION;
    const throttle = Math.max(
      this.keyHeld('throttle') ? 1 : 0,
      calibratePedal(this.padThrottle, cal), this.touch.throttle);
    const brake = Math.max(
      this.keyHeld('brake') ? 1 : 0,
      calibratePedal(this.padBrake, cal), this.touch.brake);
    let steer = 0;
    if (this.keyHeld('steerLeft')) steer -= 1;
    if (this.keyHeld('steerRight')) steer += 1;
    if (steer === 0) {
      const padSteer = calibrateSteer(this.padSteer, cal);
      steer = padSteer !== 0 ? padSteer : this.touch.steer;
    }
    // Keyboard shift edges remain fixed in v1; reverse remains KeyR.
    return { throttle, brake, steer, handbrake: Boolean(this.handbrake || this.padHandbrake || this.touch.handbrake || this.keyHeld('handbrake')),
      shiftUp: this.shiftUpPressed || this._keyShiftUpEdge, shiftDown: this.shiftDownPressed || this._keyShiftDownEdge,
      reverse: this.keys.has('KeyR') };
  }
  markKeyShiftEdge(up) { if (up) this._keyShiftUpEdge = true; else this._keyShiftDownEdge = true; }
  consumeShiftEdges() { this._keyShiftUpEdge = false; this._keyShiftDownEdge = false; }
}

export function bindTouchButtons(doc, input) {
  const bind = (id, down, up) => {
    const el = doc && doc.getElementById ? doc.getElementById(id) : null;
    if (!el) return;
    const on = (e) => { e.preventDefault(); down(); el.classList.add('active'); };
    const off = (e) => { e.preventDefault(); up(); el.classList.remove('active'); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('pointercancel', off);
  };
  bind('touch-gas', () => input.touch.throttle = 1, () => input.touch.throttle = 0);
  bind('touch-brake', () => input.touch.brake = 1, () => input.touch.brake = 0);
  bind('touch-left', () => input.touch.steer = -1, () => { if (input.touch.steer < 0) input.touch.steer = 0; });
  bind('touch-right', () => input.touch.steer = 1, () => { if (input.touch.steer > 0) input.touch.steer = 0; });
  bind('touch-hand', () => input.touch.handbrake = 1, () => input.touch.handbrake = 0);
  return input;
}
