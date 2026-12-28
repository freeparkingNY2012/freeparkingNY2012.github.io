// UNSHIPPED parallel line — not imported by the src/main.js bundle; exercised by tests only. See CURRENT_STATE.md module inventory.
/**
 * Browser capability detection with honest reporting.
 * Never claims WebGPU/WASM/FFB availability unless actually present.
 */

export function detectCapabilities() {
  const hasWindow = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (!hasWindow) {
    return {
      webgl2: false,
      webgpu: false,
      audio: false,
      gamepad: false,
      touch: false,
      localStorage: false,
      deviceMemoryGb: null,
      hardwareConcurrency: null,
    };
  }

  let webgl2 = false;
  try {
    const c = document.createElement('canvas');
    webgl2 = !!c.getContext('webgl2');
  } catch {
    webgl2 = false;
  }

  let localStorageOk = false;
  try {
    const k = '__da_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    localStorageOk = true;
  } catch {
    localStorageOk = false;
  }

  return {
    webgl2,
    webgpu: typeof navigator !== 'undefined' && 'gpu' in navigator,
    audio: 'AudioContext' in window || 'webkitAudioContext' in window,
    gamepad: typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function',
    touch: 'ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0),
    localStorage: localStorageOk,
    deviceMemoryGb: typeof navigator !== 'undefined' ? navigator.deviceMemory ?? null : null,
    hardwareConcurrency: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? null : null,
  };
}
