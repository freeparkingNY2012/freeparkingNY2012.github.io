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

// ---------- remappable driving keys (task 7.3.2.1, INP-006 remainder) ----------
// Defaults reproduce the shipped layout exactly (WASD + arrows). Arrow keys
// stay active as legacy alternates for throttle/brake/steer even after a
// remap; camera/shift/pause keys in main.js are intentionally not remappable.
export const REMAPPABLE_KEY_CODES = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyI', 'KeyJ', 'KeyK', 'KeyL',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'KeyR', 'KeyH', 'KeyF', 'KeyG', 'KeyT', 'KeyY', 'KeyU', 'KeyO',
  'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'ShiftLeft', 'ShiftRight',
];
export const DEFAULT_KEY_BINDINGS = {
  throttle: 'KeyW', brake: 'KeyS', left: 'KeyA', right: 'KeyD',
  handbrake: 'Space', reverse: 'KeyR',
};
export const KEY_BINDING_ACTIONS = ['throttle', 'brake', 'left', 'right', 'handbrake', 'reverse'];
const LEGACY_KEY_ALTERNATES = { throttle: 'ArrowUp', brake: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
export function sanitizeKeyBindings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const used = new Set();
  const out = {};
  for (const action of KEY_BINDING_ACTIONS) {
    const candidates = [src[action], DEFAULT_KEY_BINDINGS[action], ...REMAPPABLE_KEY_CODES];
    let picked = null;
    for (const c of candidates) {
      if (typeof c === 'string' && REMAPPABLE_KEY_CODES.includes(c) && !used.has(c)) { picked = c; break; }
    }
    if (!picked) picked = REMAPPABLE_KEY_CODES.find((c) => !used.has(c)) || DEFAULT_KEY_BINDINGS[action];
    out[action] = picked;
    used.add(picked);
  }
  return out;
}

// ---------- wheel/pedal/shifter adapters (task 7.2.2.1, INP-004) ----------
// Many racing wheels present through the Gamepad API. Detection is a
// conservative id heuristic; mapping is profile-driven (axis/button indices
// + invert flags) and sanitised. No WebHID, no torque FFB claim (see #45).
export const DEFAULT_WHEEL_PROFILE = {
  steerAxis: 0, steerInvert: false,
  throttleAxis: -1, throttleButton: 7, throttleInvert: false,
  brakeAxis: -1, brakeButton: 6, brakeInvert: false,
  handbrakeButton: 0, shiftUpButton: 5, shiftDownButton: 4,
};
const clampIndex = (v, dflt) => (Number.isInteger(v) && v >= -1 && v <= 15 ? v : dflt);
export function sanitizeWheelProfile(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const D = DEFAULT_WHEEL_PROFILE;
  return {
    steerAxis: clampIndex(src.steerAxis, D.steerAxis),
    steerInvert: src.steerInvert === true,
    throttleAxis: clampIndex(src.throttleAxis, D.throttleAxis),
    throttleButton: clampIndex(src.throttleButton, D.throttleButton),
    throttleInvert: src.throttleInvert === true,
    brakeAxis: clampIndex(src.brakeAxis, D.brakeAxis),
    brakeButton: clampIndex(src.brakeButton, D.brakeButton),
    brakeInvert: src.brakeInvert === true,
    handbrakeButton: clampIndex(src.handbrakeButton, D.handbrakeButton),
    shiftUpButton: clampIndex(src.shiftUpButton, D.shiftUpButton),
    shiftDownButton: clampIndex(src.shiftDownButton, D.shiftDownButton),
  };
}
export function classifyGamepadId(id) {
  if (typeof id !== 'string' || !id) return false;
  const s = id.toLowerCase();
  return /wheel|racing|driving force|direct drive|\bdd\d\b|fanatec|simagic|moza|thrustmaster|\bt300\b|\bt500\b|\btgt\b|ts-pc|ts-xw|csl\s*(dd|elite)|g29|g920|g923/.test(s);
}
const padAxis = (pad, idx) => {
  if (!pad || idx < 0 || !Array.isArray(pad.axes)) return null;
  const v = pad.axes[idx];
  return Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
};
const padButtonValue = (pad, idx) => {
  if (!pad || idx < 0 || !Array.isArray(pad.buttons)) return 0;
  const b = pad.buttons[idx];
  if (typeof b === 'number') return Math.max(0, Math.min(1, b));
  if (b && typeof b === 'object') return Number.isFinite(b.value) ? Math.max(0, Math.min(1, b.value)) : (b.pressed ? 1 : 0);
  return 0;
};
const padButtonPressed = (pad, idx) => padButtonValue(pad, idx) > 0.3;
// Pedal axes convention: raw -1 = released, +1 = fully pressed (invert flips).
const pedalFromAxis = (raw, invert) => {
  const v = invert ? -raw : raw;
  return Math.max(0, Math.min(1, (v + 1) / 2));
};
export function mapWheelDevice(pad, profile, calibration) {
  const p = sanitizeWheelProfile(profile);
  const zero = { steer: 0, throttle: 0, brake: 0, handbrake: false, shiftUp: false, shiftDown: false, isWheel: false };
  if (!pad) return zero;
  let steerRaw = padAxis(pad, p.steerAxis);
  if (steerRaw === null) steerRaw = 0;
  if (p.steerInvert) steerRaw = -steerRaw;
  const steer = calibrateSteer(steerRaw, calibration);
  const tAxis = padAxis(pad, p.throttleAxis);
  const throttle = tAxis !== null ? calibratePedal(pedalFromAxis(tAxis, p.throttleInvert), calibration) : calibratePedal(padButtonValue(pad, p.throttleButton), calibration);
  const bAxis = padAxis(pad, p.brakeAxis);
  const brake = bAxis !== null ? calibratePedal(pedalFromAxis(bAxis, p.brakeInvert), calibration) : calibratePedal(padButtonValue(pad, p.brakeButton), calibration);
  return {
    steer, throttle, brake,
    handbrake: padButtonPressed(pad, p.handbrakeButton),
    shiftUp: padButtonPressed(pad, p.shiftUpButton),
    shiftDown: padButtonPressed(pad, p.shiftDownButton),
    isWheel: classifyGamepadId(pad.id),
  };
}

// ---------- per-device profiles (task 7.3 remainder, INP-006) ----------
export const MAX_DEVICE_PROFILES = 8;
export function normalizeDeviceId(id) {
  if (typeof id !== 'string') return '';
  return id.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80);
}
export function sanitizeDeviceProfiles(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= MAX_DEVICE_PROFILES) break;
    const key = normalizeDeviceId(k);
    if (!key || !v || typeof v !== 'object') continue;
    out[key] = {
      calibration: sanitizeCalibration(v.calibration),
      wheelProfile: sanitizeWheelProfile(v.wheelProfile),
    };
    count++;
  }
  return out;
}
export function saveDeviceProfile(profiles, id, entry) {
  const base = sanitizeDeviceProfiles(profiles);
  const key = normalizeDeviceId(id);
  if (!key) return base;
  const src = entry && typeof entry === 'object' ? entry : {};
  const next = {
    ...base,
    [key]: {
      calibration: sanitizeCalibration(src.calibration),
      wheelProfile: sanitizeWheelProfile(src.wheelProfile),
    },
  };
  const keys = Object.keys(next);
  if (keys.length > MAX_DEVICE_PROFILES) {
    const trimmed = {};
    for (const k of keys.slice(keys.length - MAX_DEVICE_PROFILES)) trimmed[k] = next[k];
    return trimmed;
  }
  return next;
}
export function getDeviceProfile(profiles, id) {
  const key = normalizeDeviceId(id);
  if (!key || !profiles || typeof profiles !== 'object') return null;
  const base = sanitizeDeviceProfiles(profiles);
  return base[key] || null;
}

export class InputState {
  constructor() {
    this.keys = new Set();
    this.touch = { throttle: 0, brake: 0, steer: 0 };
    this.padSteer = 0; this.padThrottle = 0; this.padBrake = 0;
    this.shiftUpPressed = false; this.shiftDownPressed = false;
    this._lastShiftUp = false; this._lastShiftDown = false;
    this._keyShiftUpEdge = false; this._keyShiftDownEdge = false;
    this.handbrake = false;
    this.bindings = sanitizeKeyBindings(null);
    this.wheelProfile = sanitizeWheelProfile(null);
    this.wheelActive = false;
    this._padPreCalibrated = false;
    this._attached = false;
    this.calibration = sanitizeCalibration(null);
    this.deviceProfiles = {};
    this.activeDeviceId = '';
    this.activeCalibration = this.calibration;
    this.activeWheelProfile = this.wheelProfile;
  }
  setCalibration(cal) { this.calibration = sanitizeCalibration(cal); this._applyActiveDevice(); return this.calibration; }
  setWheelProfile(profile) { this.wheelProfile = sanitizeWheelProfile(profile); this._applyActiveDevice(); return this.wheelProfile; }
  setDeviceProfiles(profiles) { this.deviceProfiles = sanitizeDeviceProfiles(profiles); this._applyActiveDevice(); return this.deviceProfiles; }
  _applyActiveDevice() {
    const profile = this.activeDeviceId ? getDeviceProfile(this.deviceProfiles, this.activeDeviceId) : null;
    this.activeCalibration = profile?.calibration || this.calibration;
    this.activeWheelProfile = profile?.wheelProfile || this.wheelProfile;
  }
  saveActiveDeviceProfile(calibration = this.activeCalibration, wheelProfile = this.activeWheelProfile) {
    if (!this.activeDeviceId) return null;
    this.deviceProfiles = saveDeviceProfile(this.deviceProfiles, this.activeDeviceId, { calibration, wheelProfile });
    this._applyActiveDevice();
    return this.deviceProfiles;
  }
  setKeyBindings(bindings) { this.bindings = sanitizeKeyBindings(bindings); return this.bindings; }
  attach(el) {
    if (this._attached || typeof window === 'undefined') return;
    this._attached = true;
    const target = el || window;
    target.addEventListener('keydown', (e) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code) || e.code === this.bindings.handbrake) e.preventDefault();
      this.keys.add(e.code);
      if (e.code === this.bindings.handbrake) this.handbrake = true;
    });
    target.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === this.bindings.handbrake) this.handbrake = false;
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.handbrake = false; });
  }
  pollGamepad() {
    this.padSteer = 0; this.padThrottle = 0; this.padBrake = 0;
    this.shiftUpPressed = false; this.shiftDownPressed = false;
    this.wheelActive = false; this._padPreCalibrated = false;
    this.activeDeviceId = ''; this._applyActiveDevice();
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    let pad = null;
    // A connected wheel-like device wins over a standard pad; otherwise the
    // first connected pad keeps the exact pre-existing behaviour.
    for (const p of pads) if (p && p.connected && classifyGamepadId(p.id)) { pad = p; break; }
    if (!pad) for (const p of pads) if (p && p.connected) { pad = p; break; }
    if (!pad) return null;
    this.activeDeviceId = normalizeDeviceId(pad.id);
    this._applyActiveDevice();
    if (classifyGamepadId(pad.id)) {
      const mapped = mapWheelDevice(pad, this.activeWheelProfile, this.activeCalibration);
      this.wheelActive = true; this._padPreCalibrated = true;
      this.padSteer = mapped.steer; this.padThrottle = mapped.throttle; this.padBrake = mapped.brake;
      this.shiftUpPressed = mapped.shiftUp && !this._lastShiftUp;
      this.shiftDownPressed = mapped.shiftDown && !this._lastShiftDown;
      this._lastShiftUp = mapped.shiftUp; this._lastShiftDown = mapped.shiftDown;
      if (mapped.handbrake) this.handbrake = true;
      else if (!this.keys.has(this.bindings.handbrake)) this.handbrake = false;
      return pad;
    }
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
    else if (!this.keys.has(this.bindings.handbrake)) this.handbrake = false;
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
    const b = this.bindings || DEFAULT_KEY_BINDINGS;
    const keyDown = (action) => k.has(b[action]) || (LEGACY_KEY_ALTERNATES[action] ? k.has(LEGACY_KEY_ALTERNATES[action]) : false);
    const cal = this.activeCalibration || this.calibration || DEFAULT_CALIBRATION;
    const padThrottle = this._padPreCalibrated ? this.padThrottle : calibratePedal(this.padThrottle, cal);
    const padBrake = this._padPreCalibrated ? this.padBrake : calibratePedal(this.padBrake, cal);
    const throttle = Math.max(
      keyDown('throttle') ? 1 : 0,
      padThrottle, this.touch.throttle);
    const brake = Math.max(
      keyDown('brake') ? 1 : 0,
      padBrake, this.touch.brake);
    let steer = 0;
    if (keyDown('left')) steer -= 1;
    if (keyDown('right')) steer += 1;
    if (steer === 0) {
      const padSteer = this._padPreCalibrated ? this.padSteer : calibrateSteer(this.padSteer, cal);
      steer = padSteer !== 0 ? padSteer : this.touch.steer;
    }
    // Keyboard shift edges tracked in consumeShift()
    return { throttle, brake, steer, handbrake: this.handbrake || k.has(b.handbrake),
      shiftUp: this.shiftUpPressed || this._keyShiftUpEdge, shiftDown: this.shiftDownPressed || this._keyShiftDownEdge,
      reverse: k.has(b.reverse) };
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
