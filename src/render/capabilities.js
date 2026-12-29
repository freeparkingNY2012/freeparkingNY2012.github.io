// Browser and hardware capability detection matrix.

export function detectCapabilities() {
  const hasWindow = typeof window !== 'undefined';
  const nav = typeof navigator !== 'undefined' ? navigator : {};

  let webgl2 = false;
  let webgl = false;
  let rendererName = 'none';

  if (hasWindow) {
    try {
      const c = document.createElement('canvas');
      const gl2 = c.getContext('webgl2');
      if (gl2) {
        webgl2 = true;
        webgl = true;
        const dbg = gl2.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          rendererName = gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || 'WebGL2';
        } else {
          rendererName = 'WebGL2';
        }
      } else {
        const gl = c.getContext('webgl');
        if (gl) {
          webgl = true;
          rendererName = 'WebGL1';
        }
      }
    } catch {
      webgl2 = false;
      webgl = false;
    }
  }

  return {
    webgpu: !!(nav && 'gpu' in nav),
    webgl2,
    webgl,
    canvas2d: hasWindow,
    wasmProhibited: true,
    rendererName,
    webAudio: hasWindow && !!(window.AudioContext || window.webkitAudioContext),
    gamepad: !!(nav && typeof nav.getGamepads === 'function'),
    webHID: !!(nav && 'hid' in nav),
    touch: hasWindow && ('ontouchstart' in window || (nav.maxTouchPoints || 0) > 0),
    cores: nav.hardwareConcurrency || 0,
    deviceMemoryGB: nav.deviceMemory || 0,
    pixelRatio: hasWindow ? (window.devicePixelRatio || 1) : 1,
    preferredBackend: webgl2 ? 'webgl2' : 'canvas2d',
  };
}
