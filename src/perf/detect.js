// Drive America — capability and quality-setting detection
// (task 7.1.1.1).
// Detects browser, device, and rendering capabilities over the
// renderer probe (task 3.1.1.1, DA.renderGL.detectCapabilities) and
// device hints, then collects candidate quality settings. Detection
// never throws: any failure degrades to conservative defaults.
DA.perf_detect = (function () {
  "use strict";

  // Candidate quality tiers, mirroring the config tiers (task
  // 1.4.3.1). Each entry states what it needs and the device classes
  // it suits; viability is computed from the detected capabilities.
  const CANDIDATE_TIERS = [
    { id: "low", name: "Low", minCapabilities: ["webgl2"], suits: ["mobile"] },
    { id: "medium", name: "Medium", minCapabilities: ["webgl2"], suits: ["tablet", "desktop"] },
    { id: "high", name: "High", minCapabilities: ["webgl2"], suits: ["desktop"] },
  ];

  const DEFAULTS = {
    tiers: CANDIDATE_TIERS,
  };

  // Parse a browser record from a user agent string. Pure and
  // defensive: unknown UAs yield browser "unknown" with no version.
  function parseBrowser(userAgent) {
    const ua = typeof userAgent === "string" ? userAgent : "";
    if (!ua) return { name: "unknown", version: null, engine: "unknown" };
    let name = "unknown";
    let version = null;
    let engine = "unknown";
    // Order matters: Edge/Opera contain "Chrome", Chrome contains
    // "Safari", so check the most specific tokens first.
    if (/Edg(?:e|A|iOS)?\//.test(ua)) {
      name = "edge";
      engine = "blink";
    } else if (/OPR\/|Opera/.test(ua)) {
      name = "opera";
      engine = "blink";
    } else if (/Firefox\//.test(ua)) {
      name = "firefox";
      engine = "gecko";
    } else if (/Chrome\//.test(ua) && !/Chromium/.test(ua)) {
      name = "chrome";
      engine = "blink";
    } else if (/Safari\//.test(ua)) {
      name = "safari";
      engine = "webkit";
    } else if (/AppleWebKit/i.test(ua)) {
      // Stripped WebKit UA without an explicit browser token:
      // Safari-family browser.
      name = "safari";
      engine = "webkit";
    }
    const match = ua.match(/(?:Edg(?:e|A|iOS)?|OPR|Firefox|Chrome|Safari)\/([0-9]+(?:\.[0-9]+)*)/);
    if (match) version = match[1];
    return { name, version, engine };
  }

  // Derive a device class from device hints.
  // hints: { userAgent, platform, maxTouchPoints, screenWidth, screenHeight, hardwareConcurrency, deviceMemory }
  function parseDevice(hints) {
    const h = hints || {};
    const isTablet = /iPad|Tablet|PlayBook|Silk/i.test(h.userAgent || "") ||
      (/Android/.test(h.userAgent || "") && !/Mobile/.test(h.userAgent || ""));
    // iPad Safari UAs carry a "Mobile" token, so tablet wins first.
    const isMobile = !isTablet && /Android|iPhone|iPod|Mobile/i.test(h.userAgent || "");
    let screenSize = null;
    if (Number.isFinite(h.screenWidth) && Number.isFinite(h.screenHeight)) {
      screenSize = { width: h.screenWidth, height: h.screenHeight };
    }
    const isDesktop = !isMobile && !isTablet;
    return {
      isMobile: !!isMobile,
      isTablet: !!isTablet,
      isDesktop: isDesktop,
      class: isMobile ? "mobile" : isTablet ? "tablet" : "desktop",
      platform: typeof h.platform === "string" ? h.platform : null,
      maxTouchPoints: Number.isFinite(h.maxTouchPoints) ? h.maxTouchPoints : 0,
      hardwareConcurrency: Number.isFinite(h.hardwareConcurrency) ? h.hardwareConcurrency : null,
      deviceMemory: Number.isFinite(h.deviceMemory) ? h.deviceMemory : null,
      screenSize,
    };
  }

  // Collect capability flags from device hints and the renderer
  // probe. glCapabilities: a record from DA.renderGL.detectCapabilities
  // (task 3.1.1.1); optional.
  function detectCapabilities(hints, glCapabilities) {
    const h = hints || {};
    const caps = {
      webgl2: false,
      webgpu: false,
      webAudio: false,
      gamepad: false,
      pointerLock: false,
      webhid: false,
      localStorage: false,
      indexeddb: false,
    };
    try {
      if (glCapabilities && glCapabilities.webgl2) caps.webgl2 = true;
      if (h.webgl2) caps.webgl2 = true;
      if (h.webgpu) caps.webgpu = true;
      if (h.webAudio) caps.webAudio = true;
      if (h.gamepad) caps.gamepad = true;
      if (h.pointerLock) caps.pointerLock = true;
      if (h.webhid) caps.webhid = true;
      if (h.localStorage) caps.localStorage = true;
      if (h.indexeddb) caps.indexeddb = true;
    } catch (e) {
      // Degrade to all-false; detection never throws.
    }
    // Extension flags from the renderer probe, if present.
    if (glCapabilities && glCapabilities.extensions && typeof glCapabilities.extensions === "object") {
      caps.extensions = {};
      for (const key of Object.keys(glCapabilities.extensions)) {
        try { caps.extensions[key] = !!glCapabilities.extensions[key]; } catch (e) { /* noop */ }
      }
    } else {
      caps.extensions = {};
    }
    return caps;
  }

  // Enumerate candidate quality settings for the detected
  // capabilities and device class. Each candidate is viable when all
  // its minCapabilities are present; recommendation favors the device
  // class.
  function candidateSettings(capabilities, device, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const caps = capabilities || {};
    const dev = device || { class: "desktop" };
    return p.tiers.map((tier) => {
      const viable = tier.minCapabilities.every((c) => caps[c]);
      const suits = tier.suits.includes(dev.class);
      return {
        id: tier.id,
        name: tier.name,
        viable,
        recommended: viable && suits,
        reason: viable ? (suits ? "suited to this device class" : "viable but not the usual fit for this device class") : "missing required capabilities",
      };
    });
  }

  // Run full detection. opts: { hints, glCapabilities, params }
  // hints: device hints (userAgent, platform, webgl2, ...). Never
  // throws; any internal failure degrades to conservative defaults.
  function detect(opts) {
    let result;
    try {
      const o = opts || {};
      const hints = o.hints || {};
      const browser = parseBrowser(hints.userAgent);
      const device = parseDevice(hints);
      const capabilities = detectCapabilities(hints, o.glCapabilities);
      const candidates = candidateSettings(capabilities, device, o.params);
      result = {
        browser,
        device,
        capabilities,
        candidates,
      };
    } catch (e) {
      // Last-resort conservative record — detection must never throw.
      result = {
        browser: { name: "unknown", version: null, engine: "unknown" },
        device: { isMobile: false, isTablet: false, isDesktop: true, class: "desktop" },
        capabilities: { webgl2: false, webgpu: false, webAudio: false, gamepad: false, pointerLock: false, webhid: false, localStorage: false, indexeddb: false, extensions: {} },
        candidates: DEFAULTS.tiers.map((tier) => ({ id: tier.id, name: tier.name, viable: false, recommended: false, reason: "detection failed" })),
      };
    }
    return result;
  }

  return {
    CANDIDATE_TIERS,
    DEFAULTS,
    parseBrowser,
    parseDevice,
    detectCapabilities,
    candidateSettings,
    detect,
  };
})();
