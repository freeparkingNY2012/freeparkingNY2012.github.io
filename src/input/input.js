// DRIVE AMERICA — input/input.js
// Input abstraction with calibration: keyboard/mouse now; gamepad/touch/wheel
// can feed the same normalized axes later (INP-001..). Applies a steering
// dead-zone, sensitivity, optional inversion, and per-frame steering easing so
// the yaw response feels smooth instead of snapping on/off with the keys.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.input = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Default calibration. createInput merges user options over these.
  const DEFAULTS = {
    steerSensitivity: 1.0,   // multiplier on steering authority (0.2..2.0)
    steerDeadzone: 0.05,     // |raw| below this is treated as 0 (analog sources)
    throttleDeadzone: 0.05,  // throttle/brake below this is treated as 0
    invertSteer: false,      // flip steering sign
    steerEase: 8.0,          // steering easing rate (higher = snappier, per second)
  };

  // Apply calibration to a raw steering value in [-1, 1].
  function calibrateSteer(raw, cfg) {
    let s = raw;
    if (cfg.invertSteer) s = -s;
    // dead-zone
    if (Math.abs(s) < cfg.steerDeadzone) s = 0;
    // progressive curve: softens the very center, reaches full authority at lock
    s = Math.sign(s) * Math.pow(Math.abs(s), 0.85);
    // sensitivity scales the authority
    s = s * cfg.steerSensitivity;
    return Math.max(-1, Math.min(1, s));
  }

  // Returns an input state object with normalized axes:
  //   throttle (0..1), brake (0..1), steer (-1..1, eased), and raw key flags.
  // tick(dt) eases the applied steering toward the target for smooth yaw.
  function createInput(target, options) {
    const cfg = Object.assign({}, DEFAULTS, options || {});
    const state = { throttle: 0, brake: 0, steer: 0, steerTarget: 0, keys: {}, pointer: { x: 0, y: 0, dx: 0 } };

    function onKey(e, down) {
      const k = e.code;
      state.keys[k] = down;
      update();
    }
    function update() {
      // throttle/brake (digital for keyboard; analog sources set these directly)
      if (state.keys['KeyW'] || state.keys['ArrowUp']) state.throttle = 1; else state.throttle = 0;
      if (state.keys['KeyS'] || state.keys['ArrowDown']) state.brake = 1; else state.brake = 0;
      if (state.throttle < cfg.throttleDeadzone) state.throttle = 0;
      if (state.brake < cfg.throttleDeadzone) state.brake = 0;
      // steer target from A/D and arrows, then calibrate
      const l = (state.keys['KeyA'] || state.keys['ArrowLeft']) ? 1 : 0;
      const r = (state.keys['KeyD'] || state.keys['ArrowRight']) ? 1 : 0;
      state.steerTarget = calibrateSteer(r - l, cfg);
    }

    // Poll connected gamepads and map them to the normalized axes.
    // Left stick: X = steer, Y = throttle (up) / brake (down). A connected
    // pad takes over steering; throttle/brake combine with the keys.
    function pollGamepads() {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
      let pads;
      try { pads = navigator.getGamepads(); } catch (e) { return; }
      for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        if (!pad || !pad.connected) continue;
        const ax = pad.axes || [0, 0, 0, 0];
        const stickX = ax[0] || 0;
        const stickY = ax[1] || 0;
        const gpThrottle = Math.max(0, -stickY);
        const gpBrake = Math.max(0, stickY);
        state.throttle = Math.max(state.throttle, gpThrottle);
        state.brake = Math.max(state.brake, gpBrake);
        state.steerTarget = calibrateSteer(stickX, cfg);
        break;
      }
    }

    // Ease the applied steering toward the target. Call once per sim step.
    function tick(dt) {
      dt = dt || 0;
      pollGamepads();
      const k = Math.min(1, cfg.steerEase * dt);
      state.steer += (state.steerTarget - state.steer) * k;
    }

    const kd = function (e) { onKey(e, true); };
    const ku = function (e) { onKey(e, false); };
    target.addEventListener('keydown', kd);
    target.addEventListener('keyup', ku);

    return {
      state: state,
      tick: tick,
      calibrateSteer: function (raw) { return calibrateSteer(raw, cfg); },
      setCalibration: function (opts) {
        Object.assign(cfg, opts || {});
        state.steerTarget = calibrateSteer(state.steerTarget, cfg);
      },
      getCalibration: function () {
        return {
          steerSensitivity: cfg.steerSensitivity, steerDeadzone: cfg.steerDeadzone,
          throttleDeadzone: cfg.throttleDeadzone, invertSteer: cfg.invertSteer,
        };
      },
      dispose: function () { target.removeEventListener('keydown', kd); target.removeEventListener('keyup', ku); },
    };
  }

  // Build on-screen touch controls: a steer cluster (left/right) and a
  // throttle/brake cluster (right side). Each control sets the input state
  // on touch start and releases it on touch end. Returns the root element
  // (hidden until shown). Only created/shown on touch-capable devices.
  function createTouchControls(input, rootEl, options) {
    options = options || {};
    const root = document.createElement('div');
    root.className = 'touch-controls';
    root.style.display = 'none';

    function makeBtn(label, cls, onDown, onUp) {
      const b = document.createElement('button');
      b.className = 'touch-btn ' + cls;
      b.textContent = label;
      const down = function (e) { e.preventDefault(); onDown(); };
      const up = function (e) { e.preventDefault(); if (onUp) onUp(); };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointerleave', up);
      b.addEventListener('pointercancel', up);
      return b;
    }

    const steerLeft = makeBtn('◀', 'steer', function () { input.state.steerTarget = -1; },
      function () { input.state.steerTarget = 0; });
    const steerRight = makeBtn('▶', 'steer', function () { input.state.steerTarget = 1; },
      function () { input.state.steerTarget = 0; });
    const throttle = makeBtn('GAS', 'gas', function () { input.state.throttle = 1; },
      function () { input.state.throttle = 0; });
    const brake = makeBtn('BRAKE', 'brake', function () { input.state.brake = 1; },
      function () { input.state.brake = 0; });

    const steerCluster = document.createElement('div');
    steerCluster.className = 'touch-cluster steer-cluster';
    steerCluster.appendChild(steerLeft);
    steerCluster.appendChild(steerRight);
    const pedalCluster = document.createElement('div');
    pedalCluster.className = 'touch-cluster pedal-cluster';
    pedalCluster.appendChild(throttle);
    pedalCluster.appendChild(brake);

    root.appendChild(steerCluster);
    root.appendChild(pedalCluster);
    rootEl.appendChild(root);

    return {
      root: root,
      show: function () { root.style.display = 'flex'; },
      hide: function () { root.style.display = 'none'; },
    };
  }

  return { createInput: createInput, createTouchControls: createTouchControls, calibrateSteer: calibrateSteer, DEFAULTS: DEFAULTS };
});
