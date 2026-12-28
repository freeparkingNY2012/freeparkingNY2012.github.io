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

// ---------- key remapping v1 (task 7.3.2.1 / issue #254 remap half) ----------
// Primary keyboard bindings only (throttle/brake/steer/handbrake). Defaults
// reproduce the pre-remap behaviour EXACTLY (WASD + arrows + Space). Reverse
// (KeyR) and gear-shift keys stay fixed in v1; per-device profiles deferred.
export const KEYMAP_ACTIONS = ['throttle', 'brake', 'steerLeft', 'steerRight', 'handbrake'];
export const MAX_KEYMAP_BINDS = 3;
export const DEFAULT_KEYMAP = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  steerLeft: ['KeyA', 'ArrowLeft'],
  steerRight: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
};
const KEY_CODE_RE = /^[A-Za-z][A-Za-z0-9]{0,19}$/;
// Sanitize untrusted keymap data (save file): valid KeyboardEvent.code
// strings only, deduped, capped per action, conflict-free (a code claimed
// by an earlier action in KEYMAP_ACTIONS order is dropped from later ones).
// Missing/invalid action falls back to its defaults.
export function sanitizeKeymap(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const claimed = new Set();
  const out = {};
  for (const action of KEYMAP_ACTIONS) {
    const rawList = Array.isArray(src[action]) ? src[action] : [];
    const valid = [];
    for (const code of rawList) {
      if (typeof code !== 'string' || !KEY_CODE_RE.test(code)) continue;
      if (valid.includes(code)) continue;
      valid.push(code);
      if (valid.length >= MAX_KEYMAP_BINDS) break;
    }
    let list = (valid.length ? valid : [...DEFAULT_KEYMAP[action]]).filter(c => !claimed.has(c));
    if (!list.length) list = DEFAULT_KEYMAP[action].filter(c => !claimed.has(c));
    for (const c of list) claimed.add(c);
    out[action] = list;
  }
  return out;
}
// Bind `code` as the primary key for `action`: prepended to that action's
// list (cap MAX_KEYMAP_BINDS) and stolen from every other action. Invalid
// action/code returns a sanitized clone of the input (never mutated).
export function rebindPrimary(keymap, action, code) {
  const out = sanitizeKeymap(keymap);
  if (!KEYMAP_ACTIONS.includes(action) || typeof code !== 'string' || !KEY_CODE_RE.test(code)) return out;
  for (const a of KEYMAP_ACTIONS) if (a !== action) out[a] = out[a].filter(c => c !== code);
  out[action] = [code, ...out[action].filter(c => c !== code)].slice(0, MAX_KEYMAP_BINDS);
  return out;
}
const KEY_LABELS = {
  Space: 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl',
  AltLeft: 'L Alt', AltRight: 'R Alt', CapsLock: 'Caps', PageUp: 'PgUp', PageDown: 'PgDn',
  Escape: 'Esc', Backspace: '⌫',
};
export function keyLabel(code) {
  if (typeof code !== 'string' || !code) return '—';
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  return code;
}

export class InputState {
  constructor() {
    this.keys = new Set();
    this.touch = { throttle: 0, brake: 0, steer: 0 };
    this.padSteer = 0; this.padThrottle = 0; this.padBrake = 0;
    this.shiftUpPressed = false; this.shiftDownPressed = false;
    this._lastShiftUp = false; this._lastShiftDown = false;
    this.handbrake = false;
    this._attached = false;
    this.calibration = sanitizeCalibration(null);
    this.keymap = sanitizeKeymap(null);
  }
  setCalibration(cal) { this.calibration = sanitizeCalibration(cal); return this.calibration; }
  setKeymap(km) { this.keymap = sanitizeKeymap(km); return this.keymap; }
  _key(action) { return (this.keymap[action] || []).some(c => this.keys.has(c)); }
  attach(el) {
    if (this._attached || typeof window === 'undefined') return;
    this._attached = true;
    const target = el || window;
    target.addEventListener('keydown', (e) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if ((this.keymap.handbrake || []).includes(e.code)) this.handbrake = true;
    });
    target.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if ((this.keymap.handbrake || []).includes(e.code) && !this._key('handbrake')) this.handbrake = false;
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.handbrake = false; });
  }
  pollGamepad() {
    this.padSteer = 0; this.padThrottle = 0; this.padBrake = 0;
    this.shiftUpPressed = false; this.shiftDownPressed = false;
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
    if (pad.buttons[0] && pad.buttons[0].pressed) this.handbrake = true;
    else if (!this._key('handbrake')) this.handbrake = false;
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
    const k = this.keys;
    const cal = this.calibration || DEFAULT_CALIBRATION;
    const throttle = Math.max(
      this._key('throttle') ? 1 : 0,
      calibratePedal(this.padThrottle, cal), this.touch.throttle);
    const brake = Math.max(
      this._key('brake') ? 1 : 0,
      calibratePedal(this.padBrake, cal), this.touch.brake);
    let steer = 0;
    if (this._key('steerLeft')) steer -= 1;
    if (this._key('steerRight')) steer += 1;
    if (steer === 0) {
      const padSteer = calibrateSteer(this.padSteer, cal);
      steer = padSteer !== 0 ? padSteer : this.touch.steer;
    }
    // Keyboard shift edges tracked in consumeShift()
    return { throttle, brake, steer, handbrake: this.handbrake || this._key('handbrake'),
      shiftUp: this.shiftUpPressed || this._keyShiftUpEdge, shiftDown: this.shiftDownPressed || this._keyShiftDownEdge,
      reverse: k.has('KeyR') };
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
  bind('touch-hand', () => input.handbrake = true, () => input.handbrake = false);
  return input;
}
