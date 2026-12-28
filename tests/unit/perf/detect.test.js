"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadDetect() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "perf", "detect.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "detect.js" });
  return DA.perf_detect;
}

const CHROME_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const FIREFOX_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0";
const SAFARI_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const EDGE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0";
const IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const IPAD_UA = "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

test("detect: browser parsing identifies the major browsers", () => {
  const mod = loadDetect();
  assert.strictEqual(mod.parseBrowser(CHROME_UA).name, "chrome");
  assert.strictEqual(mod.parseBrowser(FIREFOX_UA).name, "firefox");
  assert.strictEqual(mod.parseBrowser(SAFARI_UA).name, "safari");
  assert.strictEqual(mod.parseBrowser(EDGE_UA).name, "edge");
  assert.strictEqual(mod.parseBrowser("").name, "unknown");
  assert.strictEqual(mod.parseBrowser(null).name, "unknown");
});

test("detect: browser versions are extracted", () => {
  const mod = loadDetect();
  assert.strictEqual(mod.parseBrowser(CHROME_UA).version, "120.0.0.0");
  assert.strictEqual(mod.parseBrowser(FIREFOX_UA).version, "121.0");
});

test("detect: Edge is preferred over Chrome in mixed UAs", () => {
  const mod = loadDetect();
  assert.strictEqual(mod.parseBrowser(EDGE_UA).name, "edge");
});

test("detect: device classification from hints", () => {
  const mod = loadDetect();
  const mobile = mod.parseDevice({ userAgent: IPHONE_UA });
  assert.strictEqual(mobile.isMobile, true);
  assert.strictEqual(mobile.isTablet, false);
  assert.strictEqual(mobile.class, "mobile");

  const tablet = mod.parseDevice({ userAgent: IPAD_UA });
  assert.strictEqual(tablet.isTablet, true);
  assert.strictEqual(tablet.class, "tablet");

  const desktop = mod.parseDevice({ userAgent: CHROME_UA, screenWidth: 1920, screenHeight: 1080, hardwareConcurrency: 8, deviceMemory: 16 });
  assert.strictEqual(desktop.isDesktop, true);
  assert.strictEqual(desktop.class, "desktop");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(desktop.screenSize)), { width: 1920, height: 1080 });
  assert.strictEqual(desktop.hardwareConcurrency, 8);
  assert.strictEqual(desktop.deviceMemory, 16);
});

test("detect: capability flags from hints and renderer probe", () => {
  const mod = loadDetect();
  const caps = mod.detectCapabilities(
    { webgl2: true, webAudio: true, gamepad: true, localStorage: true },
    { webgl2: true, extensions: { anisotropic: true, floatRenderTargets: false } }
  );
  assert.strictEqual(caps.webgl2, true);
  assert.strictEqual(caps.webAudio, true);
  assert.strictEqual(caps.gamepad, true);
  assert.strictEqual(caps.localStorage, true);
  assert.strictEqual(caps.webgpu, false);
  assert.strictEqual(caps.extensions.anisotropic, true);
  assert.strictEqual(caps.extensions.floatRenderTargets, false);
});

test("detect: candidate settings enumerate with viability and recommendation", () => {
  const mod = loadDetect();
  const caps = { webgl2: true };
  const candidates = mod.candidateSettings(caps, { class: "desktop" });
  assert.strictEqual(candidates.length, 3);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(candidates.map((c) => c.id))), ["low", "medium", "high"]);
  for (const c of candidates) assert.strictEqual(c.viable, true, c.id + " viable with webgl2");
  // On desktop, high is recommended.
  assert.strictEqual(candidates.find((c) => c.id === "high").recommended, true);
  assert.strictEqual(candidates.find((c) => c.id === "low").recommended, false, "low not the desktop fit");
});

test("detect: candidate settings reflect device class", () => {
  const mod = loadDetect();
  const caps = { webgl2: true };
  const mobileCandidates = mod.candidateSettings(caps, { class: "mobile" });
  assert.strictEqual(mobileCandidates.find((c) => c.id === "low").recommended, true);
  assert.strictEqual(mobileCandidates.find((c) => c.id === "high").recommended, false, "high not for mobile");
  const tabletCandidates = mod.candidateSettings(caps, { class: "tablet" });
  assert.strictEqual(tabletCandidates.find((c) => c.id === "medium").recommended, true);
});

test("detect: candidate settings mark missing capabilities as not viable", () => {
  const mod = loadDetect();
  const candidates = mod.candidateSettings({ webgl2: false }, { class: "desktop" });
  for (const c of candidates) {
    assert.strictEqual(c.viable, false, c.id + " not viable without webgl2");
    assert.strictEqual(c.recommended, false);
  }
});

test("detect: full detection assembles the record", () => {
  const mod = loadDetect();
  const result = mod.detect({
    hints: {
      userAgent: CHROME_UA,
      webgl2: true,
      webAudio: true,
      localStorage: true,
      screenWidth: 2560,
      screenHeight: 1440,
    },
    glCapabilities: { webgl2: true, extensions: { anisotropic: true } },
  });
  assert.strictEqual(result.browser.name, "chrome");
  assert.strictEqual(result.device.class, "desktop");
  assert.strictEqual(result.capabilities.webgl2, true);
  assert.strictEqual(result.capabilities.extensions.anisotropic, true);
  assert.strictEqual(result.candidates.length, 3);
  assert.strictEqual(result.candidates.find((c) => c.id === "high").viable, true);
});

test("detect: detection never throws with hostile inputs", () => {
  const mod = loadDetect();
  // Hints object whose property access throws.
  const hostile = {};
  Object.defineProperty(hostile, "userAgent", {
    get() { throw new Error("boom"); },
  });
  const result = mod.detect({ hints: hostile });
  assert.ok(result, "returns a record");
  assert.strictEqual(result.browser.name, "unknown");
  assert.strictEqual(result.device.class, "desktop");
  assert.strictEqual(result.capabilities.webgl2, false);
  assert.strictEqual(result.candidates.length, 3);
});

test("detect: detection never throws when called without options", () => {
  const mod = loadDetect();
  const result = mod.detect();
  assert.ok(result);
  assert.strictEqual(result.browser.name, "unknown");
  assert.strictEqual(result.device.class, "desktop");
});

test("detect: gl capabilities merge with hint-provided ones", () => {
  const mod = loadDetect();
  const result = mod.detect({
    hints: { userAgent: CHROME_UA, webgl2: false },
    glCapabilities: { webgl2: true, extensions: {} },
  });
  assert.strictEqual(result.capabilities.webgl2, true, "probe wins when hints disagree");
});
