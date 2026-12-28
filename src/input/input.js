/*
 * input/input.js — keyboard + touch driving input with smoothing.
 * Returns a control state consumed by the vehicle physics each frame.
 * Keys: WASD / arrows drive, Space handbrake, plus edge-triggered actions
 * (camera, lights, pause, reset, time, horn) exposed via `pressed`.
 */
(function (global) {
  'use strict';
  const DA = (global.DA = global.DA || {});
  const { clamp } = DA.math;

  function createInput() {
    const keys = {};
    const pressedSet = new Set();
    const touch = { left: false, right: false, gas: false, brake: false, handbrake: false };
    const state = {
      throttle: 0, brake: 0, steer: 0, handbrake: false,
      keys, touch, pressedSet,
    };

    const GAME_KEYS = new Set([
      'KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
      'Space','KeyC','KeyL','KeyR','KeyT','KeyH','KeyP','Escape','KeyV','KeyM',
      'Digit1','Digit2','Digit3','Digit4','KeyF','KeyQ','KeyE',
    ]);

    window.addEventListener('keydown', (e) => {
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (!e.repeat) pressedSet.add(e.code);
      keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    window.addEventListener('blur', () => {
      for (const k in keys) keys[k] = false;
    });

    state.update = function (dt) {
      const left = keys.KeyA || keys.ArrowLeft || touch.left;
      const right = keys.KeyD || keys.ArrowRight || touch.right;
      const gas = keys.KeyW || keys.ArrowUp || touch.gas;
      const brakeK = keys.KeyS || keys.ArrowDown || touch.brake;

      const steerTarget = (right ? 1 : 0) - (left ? 1 : 0);
      const steerRate = steerTarget !== 0 ? 2.8 : 4.5; // return-to-center faster
      state.steer = clamp(state.steer + clamp(steerTarget - state.steer, -steerRate * dt, steerRate * dt), -1, 1);

      state.throttle = clamp(state.throttle + ((gas ? 1 : 0) - state.throttle) * Math.min(1, dt * 7), 0, 1);
      state.brake = clamp(state.brake + ((brakeK ? 1 : 0) - state.brake) * Math.min(1, dt * 9), 0, 1);
      state.handbrake = !!(keys.Space || touch.handbrake);
      return state;
    };

    state.consumePressed = function (code) {
      if (pressedSet.has(code)) { pressedSet.delete(code); return true; }
      return false;
    };
    state.anyPressedEscapeOrP = function () {
      return state.consumePressed('Escape') || state.consumePressed('KeyP');
    };

    return state;
  }

  const api = { createInput };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DA = global.DA || {};
  global.DA.inputMod = api;
})(typeof window !== 'undefined' ? window : globalThis);
