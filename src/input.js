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

// ---------- key remapping (task 7.3, primary bindings v1) ----------
// Remappable actions only; reverse (KeyR) and keyboard shift edges stay
// fixed in v1 (documented). Per-device profiles remain backlog.
export const KEYMAP_ACTIONS = ['throttle', 'brake', 'steerLeft', 'steerRight', 'handbrake'];
export const DEFAULT_KEYMAP = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  steerLeft: ['KeyA', 'ArrowLeft'],
  steerRight: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
};
const KEY_CODE_RE = /^[A-Za-z][A-Za-z0-9]{0,19}$/;
export function isValidKeyCode(c) { return typeof c === 'string' && KEY_CODE_RE.test(c); }
function cleanCodeList(rawList, dflt) {
  let list = Array.isArray(rawList) ? rawList.filter(isValidKeyCode) : [];
  list = [...new Set(list)].slice(0, 3);
  return list.length ? list : [...dflt];
}
// Sanitize any raw keymap: valid codes only, deduped, <=3 per action,
// defaults for missing/empty actions, and first-action-wins conflicts
// (an action may end up with an empty list = unbound on keyboard).
export function sanitizeKeymap(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  const taken = new Set();
  for (const action of KEYMAP_ACTIONS) {
    out[action] = cleanCodeList(src[action], DEFAULT_KEYMAP[action])
      .filter(c => { if (taken.has(c)) return false; taken.add(c); return true; });
  }
  return out;
}
// Explicit rebind: code becomes the action's primary and is removed from
// every other action (emptied actions fall back to their defaults minus
// the taken code). Invalid action/code is a no-op (returns sanitized copy).
export function rebindPrimary(keymap, action, code) {
  const out = sanitizeKeymap(keymap);
  if (!KEYMAP_ACTIONS.includes(action) || !isValidKeyCode(code)) return out;
  for (const a of KEYMAP_ACTIONS) {
    if (a === action) continue;
    out[a] = out[a].filter(c => c !== code);
    if (!out[a].length) out[a] = DEFAULT_KEYMAP[a].filter(c => c !== code).slice(0, 3);
  }
  // Replace the primary; keep secondaries (e.g. arrow keys stay bound).
  const rest = out[action].slice(1).filter(c => c !== code);
  out[action] = [code, ...rest].slice(0, 3);
  return sanitizeKeymap(out);
}
export function keyLabel(code) {
  if (!isValidKeyCode(code)) return '—';
  if (code === 'Space') return 'Space';
  if (code.startsWith('Arrow')) return code.slice(5) + ' arrow';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

// ---------- wheel / pedal / shifter adapters (task 7.2.2.1) ----------
// Many racing wheels present as standard gamepads. Detection is a
// name heuristic (documented, false positives/negatives possible —
// hardware check owed under #4). Assumed wheel layout: axes[0] steering,
// axes[2]/axes[3] pedal axes resting at -1 (DirectInput convention),
// analog triggers buttons[7]/[6] still honoured via max(), paddle
// shifters on buttons[5]/[4]. No torque FFB is claimed (rumble only).
const WHEEL_ID_PATTERNS = [
  /wheel/i, /racing/i, /thrustmaster/i, /fanatec/i, /simagic/i, /moza/i,
  /\bg29\b/i, /\bg920\b/i, /\bg923\b/i, /\bg27\b/i, /\bg25\b/i,
  /\bt300\b/i, /\bt500\b/i, /\bcsl\b/i, /direct\s*drive/i, /formula\s*wheel/i,
];
export function detectWheelLike(padId) {
  if (typeof padId !== 'string' || !padId) return false;
  return WHEEL_ID_PATTERNS.some(re => re.test(padId));
}
function clampAxis(v, dflt = 0) {
  return Math.max(-1, Math.min(1, Number.isFinite(v) ? v : dflt));
}
// Pedal axis resting at -1 (unpressed) to +1 (fully pressed) -> 0..1.
export function pedalFromAxis(v) {
  return Math.max(0, Math.min(1, (clampAxis(v, -1) + 1) / 2));
}
function buttonValue(buttons, i) {
  const b = Array.isArray(buttons) ? buttons[i] : null;
  if (!b) return 0;
  if (Number.isFinite(b.value)) return Math.max(0, Math.min(1, b.value));
  return b.pressed ? 1 : 0;
}
function buttonPressed(buttons, i) {
  const b = Array.isArray(buttons) ? buttons[i] : null;
  return !!(b && (b.pressed || b.value > 0.5));
}
// Map a Gamepad-shaped object {id, axes, buttons} through the wheel
// layout. Pure and garbage-safe; returns pressed booleans for shifters
// (edge detection stays in InputState.pollGamepad).
export function mapWheelPad(pad) {
  const axes = pad && Array.isArray(pad.axes) ? pad.axes : [];
  const buttons = pad && Array.isArray(pad.buttons) ? pad.buttons : [];
  return {
    wheelLike: detectWheelLike(pad && pad.id),
    steer: clampAxis(axes[0], 0),
    throttle: Math.max(buttonValue(buttons, 7), pedalFromAxis(axes[2])),
    brake: Math.max(buttonValue(buttons, 6), pedalFromAxis(axes[3])),
    shiftUp: buttonPressed(buttons, 5),
    shiftDown: buttonPressed(buttons, 4),
    handbrakeButton: buttonPressed(buttons, 0),
  };
}

export class InputState {
  constructor() {
    this.keys = new Set();
    this.touch = { throttle: 0, brake: 0, steer: 0 };
    this.padSteer = 0; this.padThrottle = 0; this.padBrake = 0;
    this.shiftUpPressed = false; this.shiftDownPressed = false;
    this._lastShiftUp = false; this._lastShiftDown = false;
    this.handbrake = false;
    this.padKind = null; // 'wheel' | 'pad' | null (task 7.2.2.1)
    this._attached = false;
    this.calibration = sanitizeCalibration(null);
    this.keymap = sanitizeKeymap(null);
  }
  setCalibration(cal) { this.calibration = sanitizeCalibration(cal); return this.calibration; }
  setKeymap(km) { this.keymap = sanitizeKeymap(km); return this.keymap; }
  _anyDown(action) {
    const codes = (this.keymap && this.keymap[action]) || [];
    return codes.some(c => this.keys.has(c));
  }
  attach(el) {
    if (this._attached || typeof window === 'undefined') return;
    this._attached = true;
    const target = el || window;
    target.addEventListener('keydown', (e) => {
      const prevent = new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space']);
      for (const a of KEYMAP_ACTIONS) for (const c of (this.keymap[a] || [])) prevent.add(c);
      if (prevent.has(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (this._anyDown('handbrake')) this.handbrake = true;
    });
    target.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (!this._anyDown('handbrake')) this.handbrake = false;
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
    if (!pad) { this.padKind = null; return null; }
    let up, dn;
    if (detectWheelLike(pad.id)) {
      // Wheel-like device: pedal axes + paddles via the adapter mapping.
      const m = mapWheelPad(pad);
      this.padKind = 'wheel';
      this.padSteer = m.steer; // raw; snapshot calibrates
      this.padThrottle = m.throttle;
      this.padBrake = m.brake;
      up = m.shiftUp; dn = m.shiftDown;
    } else {
      this.padKind = 'pad';
      const ax = pad.axes && pad.axes[0] ? pad.axes[0] : 0;
      this.padSteer = Math.max(-1, Math.min(1, Number.isFinite(ax) ? ax : 0)); // raw; snapshot calibrates
      this.padThrottle = pad.buttons[7] ? pad.buttons[7].value : 0;
      this.padBrake = pad.buttons[6] ? pad.buttons[6].value : 0;
      up = !!(pad.buttons[5] && pad.buttons[5].pressed);
      dn = !!(pad.buttons[4] && pad.buttons[4].pressed);
    }
    this.shiftUpPressed = up && !this._lastShiftUp;
    this.shiftDownPressed = dn && !this._lastShiftDown;
    this._lastShiftUp = up; this._lastShiftDown = dn;
    if (pad.buttons[0] && pad.buttons[0].pressed) this.handbrake = true;
    else if (!this._anyDown('handbrake')) this.handbrake = false;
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
      this._anyDown('throttle') ? 1 : 0,
      calibratePedal(this.padThrottle, cal), this.touch.throttle);
    const brake = Math.max(
      this._anyDown('brake') ? 1 : 0,
      calibratePedal(this.padBrake, cal), this.touch.brake);
    let steer = 0;
    if (this._anyDown('steerLeft')) steer -= 1;
    if (this._anyDown('steerRight')) steer += 1;
    if (steer === 0) {
      const padSteer = calibrateSteer(this.padSteer, cal);
      steer = padSteer !== 0 ? padSteer : this.touch.steer;
    }
    // Keyboard shift edges tracked in consumeShift()
    return { throttle, brake, steer, handbrake: this.handbrake || this._anyDown('handbrake'),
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
