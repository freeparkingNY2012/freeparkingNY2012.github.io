import { clamp } from '../core/math.js';

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.touch = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    this.activeDevice = 'Keyboard';
    this.onShiftUp = null;
    this.onShiftDown = null;
    this.onCamera = null;
    this.onPause = null;
    this.onReset = null;
    this._bindEvents();
  }

  _bindEvents() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        if (e.code === 'KeyE' && this.onShiftUp) this.onShiftUp();
        if (e.code === 'KeyQ' && this.onShiftDown) this.onShiftDown();
        if (e.code === 'KeyC' && this.onCamera) this.onCamera();
        if (e.code === 'Escape' && this.onPause) this.onPause();
        if (e.code === 'KeyR' && this.onReset) this.onReset();
      }
      this.keys.add(e.code);
      this.activeDevice = 'Keyboard';
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  poll(deadzone = 0.08) {
    let throttle = 0;
    let brake = 0;
    let steer = 0;
    let handbrake = false;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle = 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) brake = 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    if (this.keys.has('Space')) handbrake = true;

    // Touch controls overlay
    if (this.touch.throttle > throttle) { throttle = this.touch.throttle; this.activeDevice = 'Touch'; }
    if (this.touch.brake > brake) { brake = this.touch.brake; this.activeDevice = 'Touch'; }
    if (Math.abs(this.touch.steer) > Math.abs(steer)) { steer = this.touch.steer; this.activeDevice = 'Touch'; }
    if (this.touch.handbrake) handbrake = true;

    // Gamepad API
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads && (pads[0] || pads[1] || pads[2] || pads[3]);
      if (pad) {
        const rawSteer = pad.axes[0] || 0;
        const padSteer = Math.abs(rawSteer) < deadzone ? 0 : (rawSteer - Math.sign(rawSteer) * deadzone) / (1 - deadzone);
        const padThrottle = pad.buttons[7] ? pad.buttons[7].value : 0;
        const padBrake = pad.buttons[6] ? pad.buttons[6].value : 0;
        const padHb = pad.buttons[0] ? pad.buttons[0].pressed : false;
        if (Math.abs(padSteer) > 0.01 || padThrottle > 0.05 || padBrake > 0.05 || padHb) {
          this.activeDevice = `Gamepad (${pad.id.slice(0, 18)})`;
        }
        if (Math.abs(padSteer) > Math.abs(steer)) steer = padSteer;
        if (padThrottle > throttle) throttle = padThrottle;
        if (padBrake > brake) brake = padBrake;
        if (padHb) handbrake = true;
      }
    }

    return {
      throttle: clamp(throttle, 0, 1),
      brake: clamp(brake, 0, 1),
      steer: clamp(steer, -1, 1),
      handbrake,
    };
  }
}
