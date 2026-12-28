// Input abstraction (Phase 2.5, SPEC §8): keyboard (remappable), standard gamepad,
// touch overlay. Steering wheels/pedals appear as gamepads where the browser exposes them.
// Force feedback honesty: the Gamepad API offers rumble (vibrationActuator) only —
// this module labels it rumble and never claims torque FFB (see COMPATIBILITY_MATRIX.md).

import { clamp } from './rng.js';

export const ACTIONS = [
  ['throttle', 'Accelerate'], ['brake', 'Brake / Reverse'], ['steerLeft', 'Steer left'],
  ['steerRight', 'Steer right'], ['handbrake', 'Handbrake'], ['shiftUp', 'Shift up'],
  ['shiftDown', 'Shift down'], ['headlights', 'Headlights'], ['camera', 'Camera'],
  ['pause', 'Pause'], ['horn', 'Horn'],
];

export function keyLabel(code) {
  if (!code) return '—';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '').replace('Space', 'Space').replace('Escape', 'Esc');
}

export class Input {
  constructor(bindings) {
    this.bindings = { ...bindings };
    this.down = new Set();
    this.pressedEdges = new Set();
    this.touch = { left: false, right: false, gas: false, brake: false, handbrake: false };
    this.gamepadIndex = null;
    this.prevButtons = {};
    this.captureCallback = null;
    this.rumbleUntil = 0;
    this.rumbleIntensity = 0;

    window.addEventListener('keydown', (e) => {
      if (this.captureCallback) {
        e.preventDefault();
        const cb = this.captureCallback;
        this.captureCallback = null;
        cb(e.code);
        return;
      }
      if (!e.repeat) this.pressedEdges.add(e.code);
      this.down.add(e.code);
      // Prevent page scroll for driving keys when not typing in a form field.
      const tag = (e.target && e.target.tagName) || '';
      if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); this.touch = { left: false, right: false, gas: false, brake: false, handbrake: false }; });
    window.addEventListener('gamepadconnected', (e) => { this.gamepadIndex = e.gamepad.index; });
    window.addEventListener('gamepaddisconnected', (e) => {
      if (this.gamepadIndex === e.gamepad.index) this.gamepadIndex = null;
    });
    // discover already-connected gamepads
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of gps) if (g) { this.gamepadIndex = g.index; break; }
  }

  setBindings(bindings) {
    this.bindings = { ...bindings };
  }

  actionDown(action) {
    const code = this.bindings[action];
    return code ? this.down.has(code) : false;
  }
  actionPressed(action) {
    const code = this.bindings[action];
    return code ? this.pressedEdges.has(code) : false;
  }
  startCapture(cb) {
    this.captureCallback = cb;
  }
  cancelCapture() {
    this.captureCallback = null;
  }
  endFrame() {
    this.pressedEdges.clear();
  }

  gamepad() {
    if (!navigator.getGamepads) return null;
    const gps = navigator.getGamepads();
    if (this.gamepadIndex !== null && gps[this.gamepadIndex]) return gps[this.gamepadIndex];
    for (const g of gps) if (g) { this.gamepadIndex = g.index; return g; }
    return null;
  }

  curve(v, cfg) {
    const dz = cfg.deadzone ?? 0.12;
    const sens = cfg.sensitivity ?? 1.0;
    const a = Math.abs(v);
    if (a < dz) return 0;
    const t = clamp((a - dz) / (1 - dz), 0, 1);
    return Math.sign(v) * clamp(Math.pow(t, 1.25) * sens, -1, 1);
  }

  // Returns merged driving inputs for this frame.
  poll(cfg) {
    const out = {
      throttle: 0, brake: 0, steer: 0, handbrake: false,
      shiftUp: false, shiftDown: false,
      gamepadName: null, usingGamepad: false,
    };
    // keyboard (analog-ized by physics smoothing)
    if (this.actionDown('throttle') || this.down.has('ArrowUp')) out.throttle = Math.max(out.throttle, 1);
    if (this.actionDown('brake') || this.down.has('ArrowDown')) out.brake = Math.max(out.brake, 1);
    const kSteer = (this.actionDown('steerRight') || this.down.has('ArrowRight') ? 1 : 0)
      - (this.actionDown('steerLeft') || this.down.has('ArrowLeft') ? 1 : 0);
    if (kSteer !== 0) out.steer = kSteer;
    if (this.actionDown('handbrake')) out.handbrake = true;
    if (this.actionPressed('shiftUp')) out.shiftUp = true;
    if (this.actionPressed('shiftDown')) out.shiftDown = true;

    // touch
    if (this.touch.gas) out.throttle = Math.max(out.throttle, 1);
    if (this.touch.brake) out.brake = Math.max(out.brake, 1);
    if (this.touch.left) out.steer = -1;
    if (this.touch.right) out.steer = 1;
    if (this.touch.handbrake) out.handbrake = true;

    // gamepad
    const gp = this.gamepad();
    if (gpNow(gp)) {
      out.gamepadName = gp.id;
      const ax0 = gp.axes[0] ?? 0;
      const steered = this.curve(ax0, cfg);
      // gamepad steering wins for smoothness if beyond deadzone
      if (Math.abs(steered) > 0.001) { out.steer = steered; out.usingGamepad = true; }
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0;
      const lt = gp.buttons[6] ? gp.buttons[6].value : 0;
      if (rt > 0.02) { out.throttle = Math.max(out.throttle, rt); out.usingGamepad = true; }
      if (lt > 0.02) { out.brake = Math.max(out.brake, lt); out.usingGamepad = true; }
      const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
      const edge = (name, pressed) => {
        const was = !!this.prevButtons[name];
        this.prevButtons[name] = pressed;
        return pressed && !was;
      };
      if (btn(5)) out.shiftUp = true; // RB
      if (btn(4)) out.shiftDown = true; // LB
      if (edge('btn0', btn(0))) out.throttle = Math.max(out.throttle, 1);
      if (btn(0)) out.throttle = Math.max(out.throttle, 1);
      if (btn(1)) out.brake = Math.max(out.brake, 1);
      if (btn(2)) out.handbrake = true; // X
      this._gpEdgePause = edge('btn9', btn(9));
      this._gpEdgeCamera = edge('btn3', btn(3));
    }
    // rumble (NOT torque FFB)
    if (cfg.rumble && gpNow(gp) && performance.now() < this.rumbleUntil && gp.vibrationActuator) {
      try {
        gp.vibrationActuator.playEffect('dual-rumble', {
          duration: 90, strongMagnitude: this.rumbleIntensity, weakMagnitude: this.rumbleIntensity * 0.7,
        });
      } catch (e) { /* unsupported actuator — ignore */ }
    }
    return out;
  }

  rumble(intensity, durationMs = 160) {
    this.rumbleIntensity = clamp(intensity, 0, 1);
    this.rumbleUntil = performance.now() + durationMs;
  }

  bindTouchButtons() {
    const bind = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const on = (e) => { e.preventDefault(); this.touch[key] = true; el.classList.add('active'); };
      const off = (e) => { e.preventDefault(); this.touch[key] = false; el.classList.remove('active'); };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bind('touch-left', 'left'); bind('touch-right', 'right');
    bind('touch-gas', 'gas'); bind('touch-brake', 'brake'); bind('touch-hand', 'handbrake');
  }
}

function gpNow(gp) {
  return gp && gp.connected;
}
