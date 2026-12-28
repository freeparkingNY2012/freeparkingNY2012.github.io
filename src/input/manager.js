// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Unified input abstraction for keyboard, gamepad, and touch controls.
 */

export function createInputManager(config = { steerDeadzone: 0.06, steerSensitivity: 1.0 }) {
  const keys = new Set();
  const touch = { steer: 0, throttle: 0, brake: 0, handbrake: 0 };
  let activeConfig = { ...config };
  const actionListeners = new Map();

  const onKeyDown = (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      const listeners = actionListeners.get(code);
      if (listeners) listeners.forEach((fn) => fn());
    }
    keys.add(code);
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
  };

  const onBlur = () => {
    keys.clear();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
  }

  function onAction(code, fn) {
    if (!actionListeners.has(code)) actionListeners.set(code, []);
    actionListeners.get(code).push(fn);
  }

  function setConfig(cfg) {
    activeConfig = { ...activeConfig, ...cfg };
  }

  function setTouchState(partial) {
    Object.assign(touch, partial);
  }

  function applyDeadzone(val, dz) {
    if (Math.abs(val) < dz) return 0;
    const sign = Math.sign(val);
    return sign * ((Math.abs(val) - dz) / (1 - dz));
  }

  function poll() {
    let steer = touch.steer;
    let throttle = touch.throttle;
    let brake = touch.brake;
    let handbrake = touch.handbrake;

    // Keyboard
    if (keys.has('KeyA') || keys.has('ArrowLeft')) steer += 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) steer -= 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) throttle = Math.max(throttle, 1);
    if (keys.has('KeyS') || keys.has('ArrowDown')) brake = Math.max(brake, 1);
    if (keys.has('Space')) handbrake = 1;

    // Gamepad (standard mapping)
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads && Array.from(pads).find((p) => p && p.connected);
      if (pad) {
        const dz = activeConfig.steerDeadzone ?? 0.06;
        const axis = -applyDeadzone(pad.axes[0] ?? 0, dz);
        if (Math.abs(axis) > Math.abs(steer)) steer = axis;
        const rt = pad.buttons[7]?.value ?? 0;
        const lt = pad.buttons[6]?.value ?? 0;
        throttle = Math.max(throttle, rt);
        brake = Math.max(brake, lt);
        if (pad.buttons[0]?.pressed) handbrake = 1;
      }
    }

    steer = Math.max(-1, Math.min(1, steer * (activeConfig.steerSensitivity ?? 1.0)));
    return { steer, throttle, brake, handbrake };
  }

  function destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    }
  }

  return { poll, onAction, setConfig, setTouchState, destroy };
}
