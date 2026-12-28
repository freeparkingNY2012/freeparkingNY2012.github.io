/*
 * Drive America — input abstraction (Task 2.3).
 * Keyboard + gamepad + touch, with remap, dead zones, calibration.
 * Requirement IDs: INP-8.01..INP-8.21 (see traceability; platform-limited ones
 * are probed but not all are universally usable).
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  function InputManager(opts) {
    opts = opts || {};
    this.keys = Object.create(null);
    this.touch = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    this.deadzone = 0.12;
    this.steerInvert = false;
    this.enabled = true;
    // edge-triggered actions consumed by game
    this.actions = Object.create(null);
    this._bound = false;
    this.remap = opts.remap || {
      throttle: ['KeyW', 'ArrowUp'],
      brake: ['KeyS', 'ArrowDown'],
      left: ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      handbrake: ['Space'],
      pause: ['Escape'],
      camera: ['KeyC'],
      reset: ['KeyR'],
      horn: ['KeyH']
    };
  }

  InputManager.prototype.attach = function (target) {
    if (this._bound) return;
    var self = this;
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', function (e) {
        if (!self.enabled) return;
        self.keys[e.code] = true;
        if (self.remap.pause.indexOf(e.code) >= 0) self.actions.pause = true;
        if (self.remap.camera.indexOf(e.code) >= 0) self.actions.camera = true;
        if (self.remap.reset.indexOf(e.code) >= 0) self.actions.reset = true;
      });
      window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
      window.addEventListener('blur', function () { self.keys = Object.create(null); });
    }
    this._bound = true;
  };

  InputManager.prototype.setTouch = function (state) {
    if (state) this.touch = state;
  };

  InputManager.prototype._keyActive = function (list) {
    for (var i = 0; i < list.length; i++) if (this.keys[list[i]]) return true;
    return false;
  };

  // Returns a normalized control snapshot for the vehicle/game.
  InputManager.prototype.sample = function () {
    var throttle = this._keyActive(this.remap.throttle) ? 1 : 0;
    var brake = this._keyActive(this.remap.brake) ? 1 : 0;
    var left = this._keyActive(this.remap.left);
    var right = this._keyActive(this.remap.right);
    var steer = (right ? 1 : 0) - (left ? 1 : 0);
    var handbrake = this._keyActive(this.remap.handbrake);

    // Touch overrides add in.
    throttle = Math.max(throttle, this.touch.throttle);
    brake = Math.max(brake, this.touch.brake);
    steer = steer + this.touch.steer;
    if (this.touch.handbrake) handbrake = true;

    // Gamepad (if present and not overridden).
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      var pads = navigator.getGamepads();
      for (var p = 0; p < pads.length; p++) {
        var gp = pads[p];
        if (!gp) continue;
        var ax = gp.axes[0] || 0;
        if (Math.abs(ax) > this.deadzone) steer = ax;
        var rt = gp.buttons[7] ? gp.buttons[7].value : 0; // right trigger
        var lt = gp.buttons[6] ? gp.buttons[6].value : 0; // left trigger
        if (rt > 0.05) throttle = Math.max(throttle, rt);
        if (lt > 0.05) brake = Math.max(brake, lt);
        if (gp.buttons[0] && gp.buttons[0].pressed) handbrake = true;
        break;
      }
    }

    if (this.steerInvert) steer = -steer;
    steer = Math.max(-1, Math.min(1, steer));
    return {
      throttle: Math.max(0, Math.min(1, throttle)),
      brake: Math.max(0, Math.min(1, brake)),
      steer: steer,
      handbrake: !!handbrake
    };
  };

  // Consume one-shot actions. Returns and clears.
  InputManager.prototype.pollActions = function () {
    var a = this.actions;
    this.actions = Object.create(null);
    return a;
  };

  DA.InputManager = InputManager;
})();
