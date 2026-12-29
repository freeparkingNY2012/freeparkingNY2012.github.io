// Modular input abstraction: Keyboard, Gamepad, and Touch controls.

import { clamp } from '../core/math.js';

export function createInputManager(config = {}) {
  const keys = new Set();
  const touchState = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  let shiftUpQueued = false;
  let shiftDownQueued = false;
  let pauseQueued = false;
  let cameraQueued = false;

  const deadzone = config.deadzone ?? 0.08;
  const sensitivity = config.steeringSensitivity ?? 1.0;

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys.has(e.code)) {
      if (e.code === 'KeyE') shiftUpQueued = true;
      if (e.code === 'KeyQ') shiftDownQueued = true;
      if (e.code === 'Escape' || e.code === 'KeyP') pauseQueued = true;
      if (e.code === 'KeyC') cameraQueued = true;
    }
    keys.add(e.code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
  }

  function applyDeadzone(v) {
    if (Math.abs(v) < deadzone) return 0;
    return clamp((v - Math.sign(v) * deadzone) / (1 - deadzone), -1, 1);
  }

  return {
    setTouch(patch) {
      Object.assign(touchState, patch);
    },
    poll() {
      let throttle = (keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0;
      let brake = (keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0;
      let steer = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
      let handbrake = keys.has('Space') ? 1 : 0;

      // Blend touch controls
      throttle = Math.max(throttle, touchState.throttle);
      brake = Math.max(brake, touchState.brake);
      handbrake = Math.max(handbrake, touchState.handbrake);
      if (Math.abs(touchState.steer) > Math.abs(steer)) steer = touchState.steer;

      // Poll first connected standard gamepad
      let gamepadConnected = false;
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        const pads = navigator.getGamepads();
        const pad = pads && pads.find((p) => p && p.connected);
        if (pad) {
          gamepadConnected = true;
          const axisSteer = applyDeadzone(pad.axes[0] || 0);
          if (Math.abs(axisSteer) > 0.01) steer = axisSteer;
          if (pad.buttons[7]) throttle = Math.max(throttle, pad.buttons[7].value || 0);
          if (pad.buttons[6]) brake = Math.max(brake, pad.buttons[6].value || 0);
          if (pad.buttons[0] && pad.buttons[0].pressed) handbrake = 1;
        }
      }

      const out = {
        throttle: clamp(throttle, 0, 1),
        brake: clamp(brake, 0, 1),
        steer: clamp(steer * sensitivity, -1, 1),
        handbrake: clamp(handbrake, 0, 1),
        shiftUp: shiftUpQueued,
        shiftDown: shiftDownQueued,
        pause: pauseQueued,
        cameraNext: cameraQueued,
        gamepadConnected,
      };
      shiftUpQueued = false;
      shiftDownQueued = false;
      pauseQueued = false;
      cameraQueued = false;
      return out;
    },
    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    },
  };
}
