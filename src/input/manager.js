// Drive America — unified input manager (tasks 7.1.1.1, 7.2.1.1, 7.3.1.1).
// Keyboard, gamepad (with dead-zone + expo calibration) and touch controls are
// resolved into a single normalised action snapshot, so the simulation never
// reads raw device state. Bindings are remappable and persisted. DOM-free: the
// environment (window/document/navigator) is injected, which keeps this module
// unit-testable and lets the headless smoke harness drive the game.
DA.input = (function () {
  "use strict";

  // Canonical action names. A binding maps action -> list of device keys.
  const ACTIONS = [
    "throttle", "brake", "reverse", "steerLeft", "steerRight",
    "handbrake", "shiftUp", "shiftDown", "clutch",
    "cameraNext", "cameraPrev", "horn", "lights", "wipers", "siren",
    "pause", "restart", "mapZoomIn", "mapZoomOut", "lookLeft", "lookRight",
  ];

  const DEFAULT_BINDINGS = {
    throttle: ["ArrowUp", "KeyW"],
    brake: ["ArrowDown", "KeyS"],
    reverse: ["KeyR"],
    steerLeft: ["ArrowLeft", "KeyA"],
    steerRight: ["ArrowRight", "KeyD"],
    handbrake: ["Space"],
    shiftUp: ["KeyE", "PageUp"],
    shiftDown: ["KeyQ", "PageDown"],
    clutch: ["ShiftLeft"],
    cameraNext: ["KeyC"],
    cameraPrev: ["KeyV"],
    horn: ["KeyH"],
    lights: ["KeyL"],
    wipers: ["KeyP"],
    siren: ["KeyB"],
    pause: ["Escape"],
    restart: ["KeyK"],
    mapZoomIn: ["BracketRight"],
    mapZoomOut: ["BracketLeft"],
    lookLeft: ["KeyJ"],
    lookRight: ["Keysemicolon"],
  };

  // Gamepad axis/button mapping (standard layout).
  const PAD = {
    steerAxis: 0, throttleAxis: 2, brakeAxis: 5,
    buttons: {
      throttle: 7, brake: 6, handbrake: 0, steerLeft: 14, steerRight: 15,
      cameraNext: 3, pause: 9, horn: 4, siren: 5, reverse: 1,
      shiftUp: 4, shiftDown: 5,
    },
  };

  const CAL_DEFAULTS = {
    deadzone: 0.12,
    saturation: 1.0,
    expo: 0.35,
    sensitivity: 1.0,
    invertSteer: false,
  };

  function sanitizeCalibration(raw) {
    const c = Object.assign({}, CAL_DEFAULTS, raw || {});
    const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
    c.deadzone = Math.min(0.6, Math.max(0, num(c.deadzone, CAL_DEFAULTS.deadzone)));
    c.saturation = Math.min(1, Math.max(0.2, num(c.saturation, 1)));
    c.expo = Math.min(0.9, Math.max(0, num(c.expo, CAL_DEFAULTS.expo)));
    c.sensitivity = Math.min(2.5, Math.max(0.2, num(c.sensitivity, 1)));
    c.invertSteer = !!c.invertSteer;
    return c;
  }

  // Apply dead-zone rescaling, expo curve and sensitivity to one axis value.
  function calibrateAxis(v, cal) {
    const c = cal || CAL_DEFAULTS;
    let x = Math.max(-1, Math.min(1, typeof v === "number" && isFinite(v) ? v : 0));
    const dz = c.deadzone;
    if (Math.abs(x) <= dz) return 0;
    x = (Math.sign(x) * (Math.abs(x) - dz)) / Math.max(1e-6, 1 - dz);
    x = Math.max(-1, Math.min(1, x / Math.max(0.2, c.saturation)));
    const e = c.expo || 0;
    x = (1 - e) * x + e * x * Math.abs(x);
    x *= c.sensitivity || 1;
    if (c.invertSteer) x = -x;
    return Math.max(-1, Math.min(1, x));
  }

  function normalizeKey(ev) {
    if (ev && ev.code) return ev.code;
    if (!ev || !ev.key) return null;
    const k = ev.key;
    if (k.length === 1) return "Key" + k.toUpperCase();
    return k;
  }

  class InputManager {
    constructor(env, opts) {
      const o = opts || {};
      this.env = env || (typeof window !== "undefined" ? window : {});
      this.bindings = Object.assign({}, DEFAULT_BINDINGS, o.bindings || {});
      this.calibration = sanitizeCalibration(o.calibration);
      this.pressed = Object.create(null);   // held keys (code -> true)
      this.justPressed = Object.create(null); // edge-triggered, cleared on poll
      this.justReleased = Object.create(null);
      this.pad = { connected: false, index: -1, axes: [0, 0, 0, 0], buttons: [] };
      this.touch = { active: false, steer: 0, throttle: 0, brake: 0 };
      this.connected = [];
      this._boundHandlers = null;
    }

    setBindings(map) {
      this.bindings = Object.assign({}, DEFAULT_BINDINGS, map || {});
      return this.bindings;
    }

    setCalibration(raw) {
      this.calibration = sanitizeCalibration(raw);
      return this.calibration;
    }

    // Reverse lookup: device key code -> actions it drives.
    actionsForKey(code) {
      const out = [];
      for (const a of ACTIONS) {
        const list = this.bindings[a];
        if (list && list.indexOf(code) >= 0) out.push(a);
      }
      return out;
    }

    attach() {
      const win = this.env;
      if (!win || typeof win.addEventListener !== "function") return this;
      const self = this;
      const onKeyDown = function (ev) {
        const code = normalizeKey(ev);
        if (!code) return;
        if (self.isGameKey(code) && !ev.ctrlKey && !ev.metaKey && ev.preventDefault) ev.preventDefault();
        if (!self.pressed[code]) self.justPressed[code] = true;
        self.pressed[code] = true;
      };
      const onKeyUp = function (ev) {
        const code = normalizeKey(ev);
        if (!code) return;
        self.pressed[code] = false;
        self.justReleased[code] = true;
      };
      const onBlur = function () { self.pressed = Object.create(null); self.touch = { active: false, steer: 0, throttle: 0, brake: 0 }; };
      const onPad = function (ev) {
        if (ev.type === "gamepadconnected") { self.pad.connected = true; self.pad.index = ev.gamepad && ev.gamepad.index; }
        if (ev.type === "gamepaddisconnected") { self.pad.connected = false; self.pad.index = -1; }
      };
      win.addEventListener("keydown", onKeyDown);
      win.addEventListener("keyup", onKeyUp);
      win.addEventListener("blur", onBlur);
      win.addEventListener("gamepadconnected", onPad);
      win.addEventListener("gamepaddisconnected", onPad);
      this._boundHandlers = { onKeyDown, onKeyUp, onBlur, onPad };
      return this;
    }

    detach() {
      const win = this.env;
      if (!win || !this._boundHandlers) return this;
      win.removeEventListener("keydown", this._boundHandlers.onKeyDown);
      win.removeEventListener("keyup", this._boundHandlers.onKeyUp);
      win.removeEventListener("blur", this._boundHandlers.onBlur);
      win.removeEventListener("gamepadconnected", this._boundHandlers.onPad);
      win.removeEventListener("gamepaddisconnected", this._boundHandlers.onPad);
      this._boundHandlers = null;
      return this;
    }

    isGameKey(code) {
      for (const a of ACTIONS) {
        const list = this.bindings[a];
        if (list && list.indexOf(code) >= 0) return true;
      }
      return false;
    }

    // Feed synthetic touch input (screen pads): steer -1..1, throttle/brake 0..1.
    setTouch(t) {
      const o = t || {};
      this.touch.active = !!o.active || o.steer !== undefined || o.throttle !== undefined || o.brake !== undefined;
      this.touch.steer = Math.max(-1, Math.min(1, o.steer || 0));
      this.touch.throttle = Math.max(0, Math.min(1, o.throttle || 0));
      this.touch.brake = Math.max(0, Math.min(1, o.brake || 0));
      return this.touch;
    }

    _readPad() {
      const nav = this.env.navigator || (typeof navigator !== "undefined" ? navigator : null);
      if (!nav || typeof nav.getGamepads !== "function") return null;
      let pads;
      try { pads = nav.getGamepads(); } catch (e) { return null; }
      if (!pads) return null;
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i];
        if (p && p.connected) {
          this.pad.connected = true;
          this.pad.index = i;
          this.pad.axes = Array.prototype.slice.call(p.axes, 0, 4);
          this.pad.buttons = p.buttons ? Array.prototype.slice.call(p.buttons).map((b) => (b ? (b.pressed ? 1 : (b.value || 0)) : 0)) : [];
          return p;
        }
      }
      this.pad.connected = false;
      return null;
    }

    _axisAction(action, axisValue) {
      // Analog axis drives a binary action with the same calibration curve.
      return Math.abs(calibrateAxis(axisValue, this.calibration));
    }

    // Poll a full input snapshot for this frame. `analog` exposes raw axes so
    // steering can be smoothed by the simulation instead of snapping.
    snapshot() {
      const b = this.bindings;
      const held = (code) => !!this.pressed[code];
      const down = (action) => {
        const list = b[action];
        if (!list) return false;
        for (const code of list) if (held(code)) return true;
        return false;
      };
      const edge = (action) => {
        const list = b[action];
        if (!list) return false;
        for (const code of list) if (this.justPressed[code]) return true;
        return false;
      };

      let steer = 0, throttle = 0, brake = 0;
      if (down("steerLeft")) steer -= 1;
      if (down("steerRight")) steer += 1;
      if (down("throttle")) throttle = 1;
      if (down("brake")) brake = 1;

      // Gamepad: analog steering + triggers override digital when present.
      const pad = this._readPad();
      let padAnalog = null;
      if (pad) {
        const steerAxis = calibrateAxis(pad.axes[PAD.steerAxis] || 0, this.calibration);
        const thr = Math.max(throttle, this._axisAction("throttle", pad.axes[PAD.throttleAxis] || 0));
        const brk = Math.max(brake, this._axisAction("brake", pad.axes[PAD.brakeAxis] || 0));
        const btn = (name) => (PAD.buttons[name] !== undefined && this.pad.buttons[PAD.buttons[name]] ? 1 : 0);
        throttle = Math.max(thr, btn("throttle"));
        brake = Math.max(brk, btn("brake"));
        if (Math.abs(steerAxis) > 0) steer = steerAxis;
        if (btn("steerLeft")) steer = Math.min(-1, steer - 1);
        if (btn("steerRight")) steer = Math.max(1, steer + 1);
        padAnalog = { steer: steerAxis, throttle: thr, brake: brk };
      }

      // Touch pads (mobile): analog-ish steering from screen position.
      if (this.touch.active) {
        if (this.touch.throttle) throttle = Math.max(throttle, this.touch.throttle);
        if (this.touch.brake) brake = Math.max(brake, this.touch.brake);
        if (this.touch.steer) steer = Math.max(-1, Math.min(1, steer + this.touch.steer));
      }

      const snap = {
        throttle: Math.max(0, Math.min(1, throttle)),
        brake: Math.max(0, Math.min(1, brake)),
        steer: Math.max(-1, Math.min(1, steer)),
        reverse: down("reverse") ? 1 : 0,
        handbrake: down("handbrake") ? 1 : 0,
        clutch: down("clutch") ? 1 : 0,
        shiftUp: edge("shiftUp"),
        shiftDown: edge("shiftDown"),
        cameraNext: edge("cameraNext"),
        cameraPrev: edge("cameraPrev"),
        horn: down("horn") ? 1 : 0,
        lights: edge("lights"),
        wipers: edge("wipers"),
        siren: edge("siren"),
        pause: edge("pause"),
        restart: edge("restart"),
        mapZoomIn: edge("mapZoomIn"),
        mapZoomOut: edge("mapZoomOut"),
        look: (down("lookRight") ? 1 : 0) - (down("lookLeft") ? 1 : 0),
        padAnalog: padAnalog,
        padConnected: !!pad,
        touchActive: this.touch.active,
      };
      this.justPressed = Object.create(null);
      this.justReleased = Object.create(null);
      return snap;
    }
  }

  function create(env, opts) { return new InputManager(env, opts); }

  return { InputManager, create, ACTIONS, DEFAULT_BINDINGS, PAD, sanitizeCalibration, calibrateAxis, normalizeKey };
})();
