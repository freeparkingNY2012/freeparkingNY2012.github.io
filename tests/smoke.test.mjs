/* Smoke test: executes the shipped bundle headlessly with a fake DOM + WebGL2.
 * Catches runtime errors in the boot path that static checks cannot. */
import { readFileSync } from 'node:fs';

let failures = 0;
const ok = (name, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failures++;
};

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const m = html.match(/<script>\n([\s\S]*?)\n<\/script>/);
if (!m) { console.error('no inline bundle found'); process.exit(1); }
const code = m[1];

// ---------- Fake GL ----------
const glConstants = new Map();
let glNext = 7000;
const ctx2dStub = new Proxy({}, {
  get: (t, prop) => {
    if (prop === 'canvas') return {};
    return (typeof prop === 'string') ? function () {} : undefined;
  },
  set: () => true
});

const glStub = new Proxy({}, {
  get: (t, prop) => {
    if (typeof prop !== 'string') return undefined;
    if (/^[A-Z0-9_]+$/.test(prop)) { // numeric constant, stable per name
      if (!glConstants.has(prop)) glConstants.set(prop, glNext++);
      return glConstants.get(prop);
    }
    if (prop === 'getShaderParameter' || prop === 'getProgramParameter') return () => true;
    if (prop === 'getParameter') return () => 4096;
    if (prop === 'checkFramebufferStatus') return () => glConstants.get('FRAMEBUFFER_COMPLETE') || 36053;
    if (prop === 'getShaderInfoLog' || prop === 'getProgramInfoLog') return () => '';
    if (prop === 'getAttribLocation') return () => 0;
    if (prop === 'getUniformLocation') return () => ({});
    if (prop === 'getExtension') return () => null;
    if (prop === 'createTexture' || prop === 'createBuffer' || prop === 'createVertexArray' ||
        prop === 'createFramebuffer' || prop === 'createRenderbuffer' || prop === 'createProgram' ||
        prop === 'createShader') return () => ({});
    return () => undefined; // every other method: no-op
  },
  set: () => true
});

// ---------- Fake elements ----------
function makeElement(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    width: 300, height: 150,
    value: 'auto', checked: false, textContent: '', innerHTML: '',
    classList: {
      add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    appendChild: (c) => { el.children.push(c); return c; },
    setPointerCapture: () => {},
    getContext: (kind) => (kind === '2d' ? ctx2dStub : glStub),
    closest: () => null,
    querySelectorAll: () => []
  };
  return el;
}
const elementCache = new Map();
const byId = (id) => {
  if (!elementCache.has(id)) elementCache.set(id, makeElement('div#' + id));
  return elementCache.get(id);
};

const documentStub = {
  readyState: 'complete',
  getElementById: byId,
  createElement: (tag) => makeElement(tag),
  querySelectorAll: () => [],
  addEventListener: () => {}
};

let simNow = 1000;
const rafQueue = [];
const windowStub = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener: () => {}, removeEventListener: () => {},
  AudioContext: undefined, webkitAudioContext: undefined,
  navigator: { maxTouchPoints: 0, getGamepads: () => [] },
  performance: { now: () => simNow },
  requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length; },
  console
};

globalThis.window = windowStub;
globalThis.self = windowStub;
globalThis.document = documentStub;
globalThis.performance = windowStub.performance;
globalThis.requestAnimationFrame = windowStub.requestAnimationFrame;

// ---------- Execute bundle ----------
let threw = null;
try {
  (0, eval)(code);
} catch (e) { threw = e; }
ok('bundle evaluates without throwing', !threw);
if (threw) console.log('      ' + (threw && threw.stack ? threw.stack.split('\n').slice(0, 3).join('\n') : threw));

const DA = windowStub.DA || globalThis.DA;
const game = DA && DA._game;
ok('DA._game registered', !!game);
ok('renderer created (WebGL2 accepted)', !!(game && game.renderer && !game.renderer.failed));
ok('vehicle spawned', !!(game && game.vehicle));

// ---------- Simulate frames ----------
if (game) {
  try {
    for (let i = 0; i < 40; i++) {
      simNow += 16.7;
      const cb = rafQueue.shift();
      if (cb) cb(simNow);
    }
    ok('40 frames simulated without exceptions', true);
    ok('world tiles streamed in', game.renderer && game.renderer.tiles.size >= 4);
    ok('static colliders built', game.renderer && Array.isArray(game.renderer.staticColliders));
    const st = game.renderer.staticMesh;
    ok('static world mesh uploaded', !!st && st.count > 0);
    ok('car mesh built', !!game.renderer._carMesh);
  } catch (e) {
    ok('40 frames simulated without exceptions', false);
    console.log('      ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : e));
  }

  // Enter drive mode and simulate more frames
  try {
    game.startDrive();
    for (let i = 0; i < 60; i++) {
      simNow += 16.7;
      const cb = rafQueue.shift();
      if (cb) cb(simNow);
    }
    ok('drive mode runs without exceptions', true);
    ok('fps sampler active', game.fpsShown > 0);
  } catch (e) {
    ok('drive mode runs without exceptions', false);
    console.log('      ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : e));
  }
}

process.exit(failures ? 1 : 0);
