// Drive America — boot and game orchestration (tasks 1.1.x, 3.1.x, 6.1.x, 9.x).
// Starts the shipped 3D WebGL2 game: capability detection, world generation,
// the streaming scene, the fixed-timestep driving session, the Canvas2D HUD
// overlay, audio, adaptive quality and persistence. If WebGL2 (or the scene)
// is unavailable the game falls back to the top-down Canvas 2D mode instead of
// showing an empty page — a hard requirement of SYS-0008 and the lesson of the
// grey-screen regression that this file's predecessor shipped.
DA.main = (function () {
  "use strict";

  const VERSION = "0.2.0-3d";

  const TIME_PRESETS = [
    { label: "Morning", value: "morning", seconds: 9.4 * 3600 },
    { label: "Noon", value: "noon", seconds: 12.5 * 3600 },
    { label: "Golden hour", value: "dusk", seconds: 17.9 * 3600 },
    { label: "Dawn", value: "dawn", seconds: 6.2 * 3600 },
    { label: "Night", value: "night", seconds: 22.5 * 3600 },
  ];
  const WEATHER_PRESETS = [
    { label: "Clear", value: "clear" },
    { label: "Cloudy", value: "cloudy" },
    { label: "Rain", value: "rain" },
    { label: "Fog", value: "fog" },
    { label: "Snow", value: "snow" },
  ];
  const PROFILE_PRESETS = [
    { label: "Assisted", value: "assisted" },
    { label: "Sim", value: "sim" },
    { label: "Custom", value: "custom" },
  ];
  const TIER_PRESETS = [
    { label: "Low", value: "low" },
    { label: "Medium", value: "medium" },
    { label: "High", value: "high" },
    { label: "Ultra", value: "ultra" },
  ];
  const CAMERA_PRESETS = [
    { label: "Chase", value: "chase" },
    { label: "Hood", value: "hood" },
    { label: "Close", value: "close" },
    { label: "Cinematic", value: "cinematic" },
    { label: "Free", value: "free" },
  ];

  const TIER_SETTINGS = {
    low: { chunkRadius: 2, viewDistance: 520, shadows: false, dprCap: 1, renderScale: 0.85, trafficCount: 12, vegetationDensity: 0.45 },
    medium: { chunkRadius: 3, viewDistance: 900, shadows: true, dprCap: 1.5, renderScale: 1, trafficCount: 20, vegetationDensity: 0.8 },
    high: { chunkRadius: 4, viewDistance: 1400, shadows: true, dprCap: 2, renderScale: 1, trafficCount: 28, vegetationDensity: 1 },
    ultra: { chunkRadius: 5, viewDistance: 2000, shadows: true, dprCap: 2, renderScale: 1, trafficCount: 36, vegetationDensity: 1.25 },
  };

  let app = null;

  // ------------------------------------------------------------- settings ---
  function loadSettings() {
    let saved = null;
    try {
      if (DA.save && DA.save.SaveSystem) {
        const sys = new DA.save.SaveSystem(DA.save.detectBackend());
        const res = sys.load ? sys.load() : null;
        saved = res && !res.corrupt ? res.data : null;
      }
    } catch (e) {
      saved = null;
    }
    const base = DA.config && DA.config.DEFAULTS ? JSON.parse(JSON.stringify(deepPlain(DA.config.DEFAULTS))) : {};
    if (saved && typeof saved === "object") Object.assign(base, saved);
    base.graphics = Object.assign({}, (DA.config && DA.config.DEFAULTS && DA.config.DEFAULTS.graphics) || {}, base.graphics || {});
    base.world = Object.assign({ seed: 0, chunkRadius: 3 }, base.world || {});
    base.vehicle = base.vehicle || { id: null };
    base.profile = base.profile || base.simulation && base.simulation.profile || "assisted";
    base.timeOfDay = base.timeOfDay || "morning";
    base.weather = base.weather || "clear";
    base.camera = base.camera || "chase";
    return base;
  }

  // Strip functions so a settings object can be JSON round-tripped.
  function deepPlain(obj) {
    if (Array.isArray(obj)) return obj.map(deepPlain);
    if (obj && typeof obj === "object") {
      const out = {};
      for (const k of Object.keys(obj)) if (typeof obj[k] !== "function") out[k] = deepPlain(obj[k]);
      return out;
    }
    return obj;
  }

  function persistSettings(settings) {
    try {
      if (DA.save && DA.save.SaveSystem) {
        const sys = new DA.save.SaveSystem(DA.save.detectBackend());
        sys.save && sys.save(settings);
      }
    } catch (e) {
      // Persistence is best-effort; a broken storage backend must not stop play.
    }
  }

  // ---------------------------------------------------------------- boot ----
  function boot() {
    if (app) return app;
    const doc = document;
    const win = window;
    if (!DA.game) DA.game = {};
    const settings = loadSettings();

    const overlays = DA.ui_overlays.create({ document: doc, window: win });
    if (!overlays) return null;
    DA.game.overlays = overlays;
    DA.game.settings = settings;
    overlays.showBoot("Starting systems…", 8);

    // Yield one frame so the boot screen paints before world generation runs.
    let started = false;
    const start = function () {
      if (started) return;
      started = true;
      overlays.showBoot("Generating the world…", 34);
      // Give the browser a frame to render the progress bar, then build.
      requestAnimationFrame(function () {
        try {
          app = start3d(doc, win, settings, overlays);
        } catch (e) {
          console.warn("3D boot failed, falling back to the 2D mode:", e && e.message, e && e.stack);
          app = fallback(doc, win, overlays, e);
        }
      });
    };
    requestAnimationFrame(start);
    return { settings: settings, overlays: overlays, get app() { return app; } };
  }

  function fallback(doc, win, overlays, err) {
    overlays.hideBoot();
    if (err) overlays.toast("3D unavailable — using the 2D fallback", 4200);
    DA.game = DA.game || {};
    DA.game.mode = "topdown";
    try {
      DA.mainTopdown.boot();
    } catch (e2) {
      overlays.showFatal("Drive America could not start", String(e2 && e2.message ? e2.message : e2));
      return null;
    }
    return { mode: "topdown" };
  }

  // ------------------------------------------------------------- 3D boot ----
  function start3d(doc, win, settings, overlays) {
    let canvas = doc.getElementById("da-canvas");
    if (!canvas) {
      const root = doc.getElementById("da-root") || doc.body;
      canvas = doc.createElement("canvas");
      canvas.id = "da-canvas";
      if (root && root.appendChild) root.appendChild(canvas);
    }
    if (!canvas || typeof canvas.getContext !== "function") {
      throw new Error("canvas #da-canvas is unavailable");
    }
    const ctxResult = DA.renderGL.createContext(canvas);
    if (!ctxResult.ok) throw new Error(ctxResult.reason || "WebGL2 context unavailable");
    const gl = ctxResult.gl;

    const tier = settings.graphics.tier || "medium";
    const tierOpts = TIER_SETTINGS[tier] || TIER_SETTINGS.medium;

    const session = DA.gameSession.create(Object.assign({
      seed: settings.world.seed ? settings.world.seed : DA.rng.hashSeed("drive-america-v2"),
      vehicleId: settings.vehicle.id,
      simProfile: settings.profile,
      camera: settings.camera,
      timeOfDaySeconds: (TIME_PRESETS.find(function (t) { return t.value === settings.timeOfDay; }) || TIME_PRESETS[0]).seconds,
      weather: settings.weather || "clear",
    }, tierOpts));

    overlays.showBoot("Building the scene…", 62);
    const scene = DA.renderScene3D.create(gl, session.world, Object.assign({
      shadows: tierOpts.shadows,
      dprCap: tierOpts.dprCap,
      renderScale: settings.graphics.renderScale || tierOpts.renderScale,
      viewDistance: tierOpts.viewDistance,
      chunkRadius: tierOpts.chunkRadius,
      chunkSize: session.options.chunkSize,
    }, {}));

    const input = DA.input.create(win, { calibration: settings.inputCalibration || settings.input });
    input.attach();

    const audio = createAudio(settings, session);

    const app = {
      mode: "drive3d",
      doc: doc, win: win, gl: gl, canvas: canvas,
      settings: settings, overlays: overlays, session: session, scene: scene,
      input: input, audio: audio,
      state: "driving",        // menu | driving | paused (SYS-0009: drive on boot)
      lastTime: 0,
      fpsAcc: 0, fpsFrames: 0, fps: 60,
      autosaveAcc: 0,
      rendererStats: { drawCalls: 0, triangles: 0, frameMs: 0, chunks: 0 },
      adaptive: DA.perf_adaptive ? DA.perf_adaptive.createAdaptiveController({ targetFps: 60 }) : null,
      frames: 0,
    };

    // ---- HUD + first frame ------------------------------------------------
    overlays.mountHud();
    app.resize = function () {
      const w = win.innerWidth || 1280, h = win.innerHeight || 720;
      scene.resize(w, h, win.devicePixelRatio || 1);
      overlays.resizeHud();
    };
    app.resize();
    win.addEventListener("resize", app.resize);

    canvas.addEventListener("webglcontextlost", function (ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      app.state = "paused";
      overlays.toast("GPU context lost — reload to restore the 3D view", 6000);
    });

    // Prime the chunk ring around the spawn point so the first frame has geometry.
    const p0 = session.sim.state.position;
    scene.updateStreaming([p0[0], p0[1], p0[2]], 400);

    // ---- menus ------------------------------------------------------------
    function menuConfig() {
      const cars = DA.vehicle_catalog.list().map(function (c) {
        return { label: c.name, value: c.id };
      });
      return {
        vehicles: cars,
        vehicleId: app.session.spec.id,
        selectedVehicle: {
          name: app.session.spec.name, mass: app.session.spec.mass,
          powerKw: app.session.spec.powerKw, topSpeedKmh: app.session.spec.topSpeedKmh,
        },
        profiles: PROFILE_PRESETS, profile: app.settings.profile,
        tiers: TIER_PRESETS, tier: app.settings.graphics.tier,
        times: TIME_PRESETS, time: app.settings.timeOfDay,
        weathers: WEATHER_PRESETS, weather: app.settings.weather,
        cameras: CAMERA_PRESETS, camera: app.session.cameraMode,
      };
    }

    function openMenu() {
      app.state = "menu";
      overlays.showMenu(menuConfig(), {
        resume: closeMenu,
        restart: function () { app.session.restart(); closeMenu(); },
        vehicle: function (id) {
          app.session.setVehicle(id);
          app.settings.vehicle.id = id;
          persistSettings(app.settings);
          overlays.toast("Now driving: " + (app.session.spec ? app.session.spec.name : id));
        },
        profile: function (p) {
          app.settings.profile = p;
          const next = DA.vehicle_profiles && DA.vehicle_profiles.applyToParams ? DA.vehicle_profiles.applyToParams(app.session.sim.params, p) : null;
          if (next) app.session.sim.params = next;
          persistSettings(app.settings);
          overlays.toast("Simulation profile: " + p, 1800);
        },
        tier: function (t) {
          app.settings.graphics.tier = t;
          const o = TIER_SETTINGS[t] || TIER_SETTINGS.medium;
          scene.options.shadows = o.shadows;
          scene.options.dprCap = o.dprCap;
          scene.options.renderScale = o.renderScale;
          scene.options.viewDistance = o.viewDistance;
          scene.options.chunkRadius = o.chunkRadius;
          app.session.options.trafficCount = o.trafficCount;
          app.session.options.viewDistance = o.viewDistance;
          app.resize();
          persistSettings(app.settings);
          overlays.toast("Graphics tier: " + t);
        },
        time: function (v) {
          const preset = TIME_PRESETS.find(function (t) { return t.value === v; });
          app.settings.timeOfDay = v;
          if (preset) app.session.time = preset.seconds;
          persistSettings(app.settings);
        },
        weather: function (v) {
          app.settings.weather = v;
          app.session.world.weather.setWeather(v === "auto" ? null : v, v === "clear" ? 0 : 0.65);
          app.session.wetness = app.session.world.weather.surfaceWetness();
          persistSettings(app.settings);
          overlays.toast("Weather: " + v);
        },
        camera: function (v) { app.session.setCamera(v); },
      });
    }

    function closeMenu() {
      overlays.hideMenu();
      app.state = "driving";
      app.lastTime = 0;
      if (audio && audio.resume) audio.resume();
    }

    function togglePause(force) {
      if (app.state === "menu") return;
      if (app.state === "driving" || force === true) {
        app.state = "paused";
        app.session.paused = true;
        const s = app.session;
        overlays.showPause(
          Math.round(s.distance / 100) / 10 + " km driven · top " + Math.round(s.topSpeedKmh) +
          " km/h · " + s.traffic.length + " vehicles nearby",
          {
            resume: function () { app.state = "driving"; app.session.paused = false; overlays.hidePause(); },
            menu: function () { overlays.hidePause(); openMenu(); },
            restart: function () { app.session.restart(); app.state = "driving"; app.session.paused = false; overlays.hidePause(); },
          }
        );
      } else {
        app.state = "driving";
        app.session.paused = false;
        overlays.hidePause();
      }
    }

    // Game-first boot (SYS-0009): the player is already behind the wheel. The
    // setup menu stays one keystroke away (Esc -> Options) instead of gating the
    // first frame behind a screen of settings.
    app.state = "driving";
    app.session.paused = false;

    // ---- audio ------------------------------------------------------------
    function createAudio(cfg, sess) {
      const AC = win.AudioContext || win.webkitAudioContext;
      if (!AC) return null;
      let ac = null;
      const api = {
        ready: false,
        resume: function () {
          if (!ac) {
            try { ac = new AC(); } catch (e) { return; }
            try {
              api.master = ac.createGain();
              api.master.gain.value = cfg.audio && cfg.audio.masterVolume !== undefined ? cfg.audio.masterVolume : 0.7;
              api.master.connect(ac.destination);
              api.engine = DA.audio_engine.createEngineSound({
                context: ac,
                params: { gears: 6, transmission: "automatic", muted: false },
              });
              if (api.engine.start) api.engine.start();
              if (api.engine.state && api.engine.state.graph && api.engine.state.graph.gain && api.engine.state.graph.gain.connect) {
                api.engine.state.graph.gain.connect(api.master);
              }
              if (DA.audio_environment) {
                api.env = DA.audio_environment.createEnvironmentSound({ context: ac });
                if (api.env.start) api.env.start();
                if (api.env.state && api.env.state.graph && api.env.state.graph.out && api.env.state.graph.out.connect) {
                  api.env.state.graph.out.connect(api.master);
                }
              }
              api.ready = true;
            } catch (e) {
              api.ready = false;
            }
          }
          if (ac.state === "suspended" && ac.resume) ac.resume();
        },
        update: function (sim, dt, speedMs, surface, weather) {
          if (!api.ready || !ac) return;
          try {
            if (api.engine && api.engine.update) {
              api.engine.update({ rpm: sim.engine.rpm, throttle: sim.engine.throttle, gear: sim.state.gear, load: sim.engine.load });
            }
            if (api.env && api.env.update) {
              api.env.update({ speed: Math.abs(speedMs || 0), surface: surface, weather: weather });
            }
          } catch (e) { /* audio must never break the frame */ }
        },
        honk: function () {
          if (!api.ready || !ac) return;
          try {
            const o = ac.createOscillator();
            const g = ac.createGain();
            o.type = "square";
            o.frequency.value = 420;
            g.gain.value = 0.06;
            o.connect(g); g.connect(api.master || ac.destination);
            o.start();
            o.stop(ac.currentTime + 0.22);
          } catch (e) {}
        },
        siren: function (on) {
          if (!api.ready || !ac) return;
          try {
            if (on && !api._siren) {
              const o = ac.createOscillator();
              const g = ac.createGain();
              o.type = "sawtooth";
              o.frequency.value = 700;
              g.gain.value = 0.04;
              o.connect(g); g.connect(api.master || ac.destination);
              o.start();
              api._siren = { o: o, g: g };
            } else if (!on && api._siren) {
              try { api._siren.o.stop(); } catch (e) {}
              api._siren = null;
            }
            if (api._siren) {
              api._siren.o.frequency.value = 620 + Math.sin(ac.currentTime * 6) * 180;
            }
          } catch (e) {}
        },
      };
      win.addEventListener("pointerdown", api.resume, { passive: true });
      win.addEventListener("keydown", api.resume, { passive: true });
      void sess;
      return api;
    }

    // ---- frame loop -------------------------------------------------------
    app.frame = function (now) {
      const dt = app.lastTime ? Math.min(0.06, (now - app.lastTime) / 1000) : 0.016;
      app.lastTime = now;
      app.frames++;

      const snap = app.input.snapshot();

      if (app.state === "driving") {
        if (snap.pause) togglePause();
        if (snap.cameraNext) { app.session.setCamera(app.session.cycleCamera(1)); overlays.toast("Camera: " + app.session.cameraMode, 1200); }
        if (snap.cameraPrev) { app.session.setCamera(app.session.cycleCamera(-1)); overlays.toast("Camera: " + app.session.cameraMode, 1200); }
        if (snap.restart) { app.session.restart(); overlays.toast("Drive restarted", 1500); }
        if (snap.mapZoomIn) overlays.setZoom(overlays.zoom * 1.35);
        if (snap.mapZoomOut) overlays.setZoom(overlays.zoom / 1.35);
        if (snap.horn && app.audio && app.audio.honk) app.audio.honk();
        if (snap.lights) overlays.toast("Lights " + (app.settings.lightsOn = !app.settings.lightsOn ? "on" : "off"), 1200);
        if (snap.wipers) overlays.toast("Wipers toggled", 1200);
        app.session.update(dt, snap);
        if (snap.siren) app.session.policeEngine.update(0, app.session.sim.state);
        app.audio && app.audio.update(app.session.sim, dt, app.session.sim.state.speed, app.session.sim.state.surface, app.session.world.weather.state);
        app.audio && app.audio.siren(app.session.police.some(function (p) { return p.siren; }));
        app.session.sim.state.sirenOn = app.session.police.some(function (p) { return p.siren; });
      } else if (app.state === "paused" && snap.pause) {
        togglePause(false);
      }

      const st = app.session.sim.state;

      // Stream geometry around the camera, within a small per-frame budget.
      app.scene.camera = app.session.updateCamera(app.scene.camera, dt, snap);
      const camPos = app.scene.camera.position;
      const up = app.scene.updateStreaming(camPos, app.state === "driving" ? 6 : 12);
      app.rendererStats.chunks = app.scene.resident;
      app.rendererStats.uploads = up.uploaded;

      const frame = app.session.frameState(app.scene.camera);
      frame.waterLevel = app.session.world.waterLevel;
      const stats = app.scene.render(frame);
      app.rendererStats.drawCalls = stats.drawCalls;
      app.rendererStats.triangles = Math.round(stats.triangles);
      app.rendererStats.frameMs = Math.round(stats.frameMs * 100) / 100;
      app.session.rendererStats = app.rendererStats;

      // HUD
      const hudInput = app.session.hudInput();
      overlays.paint(hudInput, app.session, dt);

      // Session messaging (state transitions the player must see)
      if (app.session.busted && !app._bustShown) {
        app._bustShown = true;
        overlays.toast("Busted — pull over. Press K to restart the drive.", 5000);
      }
      if (!app.session.busted) app._bustShown = false;

      // Adaptive quality (task 7.x): drop the internal resolution before
      // dropping the frame rate.
      if (app.adaptive && app.adaptive.observe) {
        try {
          const decision = app.adaptive.observe(dt * 1000);
          if (decision && decision.changed && app.adaptive.TIERS) {
            const idx = Math.max(0, app.adaptive.TIERS.indexOf(decision.tier));
            const scales = [0.62, 0.75, 0.88, 1, 1];
            const scale = scales[Math.min(scales.length - 1, idx)];
            if (scale !== app.scene.options.renderScale) {
              app.scene.options.renderScale = scale;
              app.resize();
              overlays.toast("Adaptive quality: " + decision.tier, 1800);
            }
          }
        } catch (e) { /* the controller is advisory only */ }
      }

      // Autosave progress every 5 s of driving.
      app.autosaveAcc += dt;
      if (app.autosaveAcc > 5) {
        app.autosaveAcc = 0;
        app.settings.progress = {
          distanceM: Math.round(app.session.distance),
          topSpeedKmh: Math.round(app.session.topSpeedKmh),
          crashes: app.session.crashes,
          seconds: Math.round(app.session.duration),
          vehicleId: app.session.spec.id,
        };
        persistSettings(app.settings);
      }

      void st;
      requestAnimationFrame(app.frame);
    };

    requestAnimationFrame(app.frame);

    DA.game = Object.assign(DA.game || {}, {
      mode: "drive3d", session: app.session, scene: app.scene, input: app.input,
      world: app.session.world, sim: app.session.sim, app: app, overlays: overlays,
      settings: settings, version: VERSION,
    });
    win.addEventListener("load", function () { app.resize(); });
    app.resize();
    overlays.hideBoot();
    overlays.toast("Drive America " + VERSION + " — press ↑ to drive, C for cameras", 5200);
    return app;
  }

  DA.boot = boot;
  return { boot: boot, VERSION: VERSION, TIER_SETTINGS: TIER_SETTINGS, loadSettings: loadSettings };
})();
