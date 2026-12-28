/*
 * Drive America — game orchestration (Task 2.5.2, 5.4, 3.6-lite, 7.2, 9.x).
 * States: menu -> drive <-> pause. Garage/settings are menu panels.
 * Camera: chase (default) / cockpit / near-far. Collisions vs trees/buildings.
 * Adaptive quality: runtime frame-time measurement drops tier if unstable.
 * Persistence via DA.Storage (versioned).
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  var SAVE_KEYS = { vehicle: 'selectedVehicle', quality: 'quality', volume: 'volume',
                    muted: 'muted', assists: 'assists', preset: 'preset',
                    steerInvert: 'steerInvert', seed: 'worldSeed' };

  function Game() {
    this.state = 'menu';           // menu | drive | pause
    this.panel = 'info';
    this.renderer = null;
    this.vehicle = null;
    this.vehicleSpec = null;
    this.terrainHeight = 0;
    this.cameraMode = 0;           // 0 chase, 1 cockpit, 2 far
    this.camPos = [0, 3, -8];
    this.camTarget = [0, 1, 0];
    this.fov = 1.13;
    this.time = 0;
    this.frameEMA = 16.7;
    this.slowFrames = 0;
    this.lastHealCheck = 0;
    this.lastPoseSave = null;      // last on-road pose for respawn
    this.poseTimer = 0;
    this.debugTimer = 0;
    this.fpsTimer = 0; this.fpsFrames = 0; this.fpsShown = 60;

    this.settings = {
      vehicle: 'muscle69',
      quality: 'auto',
      volume: 0.6,
      muted: false,
      assists: 'assisted',
      preset: 'driving',
      steerInvert: false,
      seed: 'drive-america-one'
    };

    this.audio = new DA.AudioEngine();
    this.input = new DA.InputManager({});
    this.loop = null; // created in bindLoop()
  }

  Game.prototype.bindLoop = function () {
    var self = this;
    this.loop = new DA.FixedLoop({
      fixedDt: 1 / 120,
      maxSteps: 8,
      onFixed: function (dt) { self.stepPhysics(dt); },
      onRender: function (alpha) { self.renderFrame(alpha); }
    });
  };

  Game.prototype.init = function (canvas) {
    var self = this;
    this.canvas = canvas;

    // Load persisted settings
    try {
      var saved = DA.Storage.getSettings() || {};
      for (var k in this.settings) if (saved[k] != null) this.settings[k] = saved[k];
    } catch (e) { /* corrupted save ignored */ }

    // Renderer
    this.renderer = new DA.Renderer(canvas);
    if (this.renderer.failed) {
      DA.UI && DA.UI.toast && DA.UI.toast('WebGL2 unavailable — cannot start engine.');
      this.glFailed = true;
      return false;
    }
    this.renderer.setWorldSeed(this.settings.seed);

    // Vehicle
    this.selectVehicle(this.settings.vehicle, true);

    // Input
    this.input.attach(window);
    this.input.steerInvert = this.settings.steerInvert;

    // UI
    DA.UI.init(this);
    DA.UI.setSeedLabel(this.settings.seed);
    DA.UI.syncSettings(this.settings);
    DA.UI.syncGarageSelection(this.settings.vehicle);
    DA.UI.showMenu();

    this.bindLoop();
    this.applyPreset(this.settings.preset, true);
    this.applyQuality(this.settings.quality);

    // Quality select element uses 'auto' + explicit tiers
    var qSel = document.getElementById('set-quality');
    if (qSel) qSel.value = this.settings.quality;

    // Start render loop
    var last = performance.now();
    function frame(now) {
      var dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      // frame-time adaptive quality
      self.frameEMA = self.frameEMA * 0.95 + (dt * 1000) * 0.05;
      if (self.state === 'drive' && self.settings.quality === 'auto') self._adaptiveQuality(dt);
      self.fpsTimer += dt; self.fpsFrames++;
      if (self.fpsTimer >= 0.5) { self.fpsShown = Math.round(self.fpsFrames / self.fpsTimer); self.fpsTimer = 0; self.fpsFrames = 0; }
      self.loop.frame(dt);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return true;
  };

  // ---------- Settings / persistence ----------
  Game.prototype._persist = function () {
    var s = {};
    for (var k in this.settings) s[k] = this.settings[k];
    DA.Storage.setSettings(s);
  };

  Game.prototype.selectVehicle = function (id, silent) {
    var spec = null;
    for (var i = 0; i < DA.VEHICLES.length; i++) if (DA.VEHICLES[i].id === id) spec = DA.VEHICLES[i];
    if (!spec) spec = DA.VEHICLES[0];
    this.settings.vehicle = spec.id;
    this.vehicleSpec = spec;
    this.vehicle = DA.makeVehicle(spec.id);
    this.vehicle.assists = DA.ASSISTS[this.settings.assists] || DA.ASSISTS.assisted;
    this._spawnVehicle(true);
    if (this.renderer) this.renderer.buildVehicleMesh(spec);
    if (!silent) { this._persist(); DA.UI.syncGarageSelection(spec.id); DA.UI.toast(spec.name + ' selected'); }
  };

  Game.prototype._spawnVehicle = function (fresh) {
    var v = this.vehicle;
    v.x = 0; v.z = 0; v.yaw = 0; v.vx = 0; v.vy = 0; v.yawRate = 0;
    v.steer = 0; v.throttleSm = 0; v.brakeSm = 0; v.damage = 0;
    this.terrainHeight = this.renderer ? this.renderer.terrain.height(0, 0) : 0;
    v.y = this.terrainHeight;
    this.lastPoseSave = { x: v.x, z: v.z, yaw: v.yaw };
    this.camPos = [v.x - Math.sin(v.yaw) * 8, v.y + 3.4, v.z - Math.cos(v.yaw) * 8];
    this.camTarget = [v.x, v.y + 1, v.z];
  };

  Game.prototype.setQuality = function (tier) {
    this.settings.quality = tier;
    this.applyQuality(tier);
    this._persist();
  };

  Game.prototype.applyQuality = function (tier) {
    var effective = tier;
    if (tier === 'auto') effective = 'medium'; // initial; adaptive adjusts
    if (this.renderer) this.renderer.setQuality(effective);
  };

  Game.prototype._adaptiveQuality = function (dt) {
    // If sustained slow frames, drop tier once (honest runtime measurement).
    if (this.frameEMA > 21) this.slowFrames++; else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 240) { // ~4 s of sustained slowness
      var tiers = ['low', 'medium', 'high', 'ultra'];
      var cur = tiers.indexOf(this._autoTier || 'medium');
      if (cur > 0) {
        this._autoTier = tiers[cur - 1];
        this.renderer.setQuality(this._autoTier);
        DA.UI.toast('Graphics lowered to ' + this._autoTier + ' for performance');
      }
      this.slowFrames = 0;
    }
  };

  Game.prototype.setVolume = function (v) { this.settings.volume = v; this.audio.setVolume(v); this._persist(); };
  Game.prototype.setMuted = function (m) { this.settings.muted = m; this.audio.setMuted(m); this._persist(); };
  Game.prototype.setSteerInvert = function (b) { this.settings.steerInvert = b; this.input.steerInvert = b; this._persist(); };
  Game.prototype.setAssists = function (a) {
    this.settings.assists = a;
    if (this.vehicle) this.vehicle.assists = DA.ASSISTS[a] || DA.ASSISTS.assisted;
    this._persist();
  };

  Game.prototype.applyPreset = function (id, silent) {
    var preset = null;
    for (var i = 0; i < DA.UI_PRESETS.length; i++) if (DA.UI_PRESETS[i].id === id) preset = DA.UI_PRESETS[i];
    if (!preset) preset = DA.UI_PRESETS[0];
    this.settings.preset = preset.id;
    this.settings.assists = preset.assists;
    if (this.vehicle) this.vehicle.assists = DA.ASSISTS[preset.assists];
    DA.UI.setPresetHudClass(preset.hud);
    this._debugOverlay = !!preset.debug;
    this._persist();
    DA.UI.syncSettings(this.settings);
    if (!silent) DA.UI.toast('Preset: ' + preset.label);
  };

  Game.prototype.resetSave = function () {
    DA.Storage.clear();
    this.settings = { vehicle: 'muscle69', quality: 'auto', volume: 0.6, muted: false,
      assists: 'assisted', preset: 'driving', steerInvert: false, seed: 'drive-america-one' };
    this.renderer.setWorldSeed(this.settings.seed);
    this.selectVehicle('muscle69', true);
    this.audio.setVolume(0.6); this.audio.setMuted(false);
    DA.UI.syncSettings(this.settings);
    DA.UI.setSeedLabel(this.settings.seed);
    DA.UI.toast('Save data reset');
    this._persist();
  };

  Game.prototype.randomizeWorld = function () {
    var seed = 'drive-america-' + Math.floor(Math.random() * 1e9);
    this.settings.seed = seed;
    this.renderer.setWorldSeed(seed);
    this._spawnVehicle(true);
    this._persist();
    DA.UI.setSeedLabel(seed);
    DA.UI.toast('New world: ' + seed);
  };

  // ---------- State transitions ----------
  Game.prototype.showPanel = function (name) {
    this.panel = name;
    DA.UI.showPanel(name);
    if (name === 'garage') DA.UI.syncGarageSelection(this.settings.vehicle);
    else if (name === 'settings') DA.UI.syncSettings(this.settings);
  };

  Game.prototype.startDrive = function () {
    this.state = 'drive';
    this.audio.start();
    this.renderer.setQuality(this.settings.quality === 'auto' ? (this._autoTier || 'medium') : this.settings.quality);
    DA.UI.showHUD();
    DA.UI.showPanel('info');
  };

  Game.prototype.resume = function () {
    if (this.state !== 'pause') return;
    this.state = 'drive';
    DA.UI.hidePause();
    this.audio.start();
  };

  Game.prototype.togglePauseSettings = function () {
    // Simple inline toggle on pause screen
    var el = document.getElementById('pause-settings');
    if (el) el.classList.toggle('hidden');
  };

  Game.prototype.restartDrive = function () {
    this._spawnVehicle(true);
    this.state = 'drive';
    DA.UI.hidePause();
  };

  Game.prototype.quitToMenu = function () {
    this.state = 'menu';
    this._spawnVehicle(true);
    DA.UI.showMenu();
  };

  Game.prototype.setTouchState = function (s) { this.input.setTouch(s); };

  // ---------- Fixed-step physics ----------
  Game.prototype.stepPhysics = function (dt) {
    var actions = this.input.pollActions();

    if (this.state === 'drive' && actions.pause) {
      this.state = 'pause';
      DA.UI.showPause();
      return;
    } else if (this.state === 'pause' && actions.pause) {
      this.resume();
      return;
    }
    if (this.state !== 'drive') return;

    if (actions.camera) {
      this.cameraMode = (this.cameraMode + 1) % 3;
      DA.UI.toast(['Chase camera', 'Cockpit view', 'Far camera'][this.cameraMode]);
    }
    if (actions.reset) this._respawnOnRoad();

    var v = this.vehicle;
    var input = this.input.sample();
    var onRoadInfo = this.renderer.roads.nearest(v.x, v.z);

    // Collisions vs static colliders (circle pushout + speed loss)
    var colliders = this.renderer.staticColliders;
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      var dx = v.x - c.x, dz = v.z - c.z;
      var distSq = dx * dx + dz * dz;
      var minDist = c.r + 1.35; // car half-width margin
      if (distSq < minDist * minDist && distSq > 1e-6) {
        var dist = Math.sqrt(distSq);
        var nx = dx / dist, nz = dz / dist;
        var push = minDist - dist;
        v.x += nx * push; v.z += nz * push;
        // velocity along normal -> impact
        var fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
        var vAlong = fx * v.vx; // approx forward
        var impactSpeed = Math.sqrt(v.vx * v.vx + v.vy * v.vy);
        if (v.collisionTimer <= 0 && impactSpeed > 3) {
          this.audio.impact(Math.min(1, impactSpeed / 28));
          v.collisionTimer = 0.8;
          v.damage = Math.min(100, v.damage + impactSpeed * 0.45);
        }
        // kill normal velocity component (simple: damp both)
        v.vx *= 0.42; v.vy *= 0.42;
        v.yawRate *= 0.5;
      }
    }

    // Step the vehicle
    v.step(dt, input, onRoadInfo);

    // Terrain height under vehicle (+ pitch from slope for feel)
    this.terrainHeight = this.renderer.terrain.height(v.x, v.z);
    v.y = this.terrainHeight;

    // Remember last on-road pose for respawn
    this.poseTimer += dt;
    if (onRoadInfo.onRoad && this.poseTimer > 2.0) {
      this.poseTimer = 0;
      this.lastPoseSave = { x: v.x, z: v.z, yaw: v.yaw };
    }

    // Audio
    var slip = Math.abs(v.slipR) + Math.abs(v.slipF) * 0.5;
    this.audio.update(v, input.throttle, slip);
  };

  Game.prototype._respawnOnRoad = function () {
    var p = this.lastPoseSave || { x: 0, z: 0, yaw: 0 };
    var v = this.vehicle;
    v.x = p.x; v.z = p.z; v.yaw = p.yaw;
    v.vx = 0; v.vy = 0; v.yawRate = 0; v.steer = 0;
    v.y = this.renderer.terrain.height(v.x, v.z);
    DA.UI.toast('Respawned on road');
  };

  // ---------- Render ----------
  Game.prototype.renderFrame = function (alpha) {
    var v = this.vehicle;
    if (!v || !this.renderer) return;

    // Rebuild world geometry as needed
    this.renderer._ensureTiles(v.x, v.z);
    this.renderer._ensureStatic(v.x, v.z);

    // Camera
    var speed = v.speed;
    var fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    var desired, target, fov;
    if (this.cameraMode === 1) {
      // cockpit (left seat, as in US cars)
      desired = [v.x + fx * 0.35 + fz * 0.42, v.y + 1.18, v.z + fz * 0.35 - fx * 0.42];
      target = [v.x + fx * 30, v.y + 1.02, v.z + fz * 30];
      fov = 1.22;
      this.camPos = desired; this.camTarget = target;
    } else {
      var back = this.cameraMode === 2 ? 11.5 : 7.6;
      var up = this.cameraMode === 2 ? 4.6 : 2.75;
      desired = [v.x - fx * back, v.y + up, v.z - fz * back];
      var k = 1 - Math.exp(-5.2 * (1 / 60));
      this.camPos[0] += (desired[0] - this.camPos[0]) * k;
      this.camPos[1] += (desired[1] - this.camPos[1]) * k;
      this.camPos[2] += (desired[2] - this.camPos[2]) * k;
      target = [v.x + fx * 6.5, v.y + 0.9, v.z + fz * 6.5];
      this.camTarget = target;
      fov = 1.10 + Math.min(0.24, speed * 0.0042);
    }
    this.fov = fov;

    this.renderer.render({
      eye: this.camPos,
      target: this.camTarget,
      fovy: this.fov,
      vehicle: v,
      carPos: [v.x, v.y, v.z]
    });

    // HUD update
    var presetObj = null;
    for (var i = 0; i < DA.UI_PRESETS.length; i++) if (DA.UI_PRESETS[i].id === this.settings.preset) presetObj = DA.UI_PRESETS[i];
    this.debugTimer += 1 / 60;
    if (this.debugTimer > 0.2) {
      this.debugTimer = 0;
      this._debugLines = [
        'fps ' + this.fpsShown + '  |  ' + this.renderer.quality.toUpperCase(),
        'speed ' + (v.speed * 3.6).toFixed(1) + ' km/h   gear ' + v.gear,
        'rpm ' + Math.round(v.rpm) + '   steer ' + v.steer.toFixed(2),
        'latG ' + v.gLat.toFixed(2) + '   lonG ' + v.gLon.toFixed(2),
        'slipF ' + v.slipF.toFixed(2) + '   slipR ' + v.slipR.toFixed(2),
        'road ' + (this.renderer.roads.nearest(v.x, v.z).type || 'offroad'),
        'pos ' + v.x.toFixed(1) + ', ' + v.z.toFixed(1),
        'tiles ' + this.renderer.tiles.size
      ].join('\n');
    }

    DA.UI.updateHUD({
      speedKmh: v.speed * 3.6,
      gear: v.gear,
      rpm: v.rpm,
      redline: v.spec.redline,
      idle: v.spec.idle,
      offroad: !this.renderer.roads.nearest(v.x, v.z).onRoad,
      damage: v.damage,
      debug: this._debugOverlay,
      debugLines: this._debugLines,
      presetLabel: presetObj ? presetObj.label : ''
    });
  };

  DA.Game = Game;
})();
