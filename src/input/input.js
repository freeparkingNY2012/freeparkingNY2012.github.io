// DRIVE AMERICA — input/input.js
// Input abstraction: keyboard/mouse now; gamepad/touch/wheel in later phases (INP-001..).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.input = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Returns an input state object with normalized axes:
  //   throttle (0..1), brake (0..1), steer (-1..1), and raw key flags.
  function createInput(target) {
    const state = { throttle: 0, brake: 0, steer: 0, keys: {}, pointer: { x: 0, y: 0, dx: 0 } };

    function onKey(e, down) {
      const k = e.code;
      state.keys[k] = down;
      update();
    }
    function update() {
      // throttle/brake
      if (state.keys['KeyW'] || state.keys['ArrowUp']) state.throttle = 1; else state.throttle = 0;
      if (state.keys['KeyS'] || state.keys['ArrowDown']) state.brake = 1; else state.brake = 0;
      // steer from A/D and arrows
      const l = (state.keys['KeyA'] || state.keys['ArrowLeft']) ? 1 : 0;
      const r = (state.keys['KeyD'] || state.keys['ArrowRight']) ? 1 : 0;
      state.steer = (r - l);
    }

    const kd = function (e) { onKey(e, true); };
    const ku = function (e) { onKey(e, false); };
    target.addEventListener('keydown', kd);
    target.addEventListener('keyup', ku);

    return {
      state: state,
      dispose: function () { target.removeEventListener('keydown', kd); target.removeEventListener('keyup', ku); },
    };
  }

  return { createInput: createInput };
});
