/*
 * Drive America — UI layer (Task 6.x).
 * DOM overlay: boot/menu/garage/settings/pause + driving HUD + presets.
 * All styling is embedded CSS (index.html template) — no external assets.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  function $(id) { return document.getElementById(id); }

  var PRESETS = [
    { id: 'driving', label: 'Driving', assists: 'assisted', hud: 'hud-normal', debug: false, desc: 'Balanced assistance for the open road.' },
    { id: 'casual', label: 'Casual', assists: 'arcade', hud: 'hud-compact', debug: false, desc: 'Relaxed, forgiving, scenic cruising.' },
    { id: 'light-racing', label: 'Light Racing', assists: 'assisted', hud: 'hud-racing', debug: false, desc: 'Light inputs, quicker responses, racing HUD.' },
    { id: 'competitive', label: 'Competitive Racing', assists: 'simulation', hud: 'hud-racing', debug: false, desc: 'No aids. Full commitment HUD.' },
    { id: 'performance', label: 'Performance Monitoring', assists: 'simulation', hud: 'hud-racing', debug: true, desc: 'Simulation + live telemetry overlay.' },
    { id: 'debugging', label: 'Debugging', assists: 'arcade', hud: 'hud-normal', debug: true, desc: 'Assists on + full diagnostics overlay.' }
  ];
  DA.UI_PRESETS = PRESETS;

    function fmtPower(spec) {
      var kw = spec.torque * spec.peakRpm / 9549;
      return Math.round(kw);
    }
    function fmtWeight(spec) { return Math.round(spec.mass); }
    function fmtDrive(spec) { return spec.drive.toUpperCase(); }

  function buildGarage() {
    var list = $('garage-list');
    if (!list) return;
    list.innerHTML = '';
    DA.VEHICLES.forEach(function (spec) {
      var card = document.createElement('button');
      card.className = 'garage-card';
      card.dataset.vehicle = spec.id;
      card.innerHTML =
        '<div class="gc-top"><span class="gc-name">' + spec.name + '</span>' +
        '<span class="gc-class">' + spec.class + '</span></div>' +
        '<div class="gc-blurb">' + spec.blurb + '</div>' +
        '<div class="gc-specs">' +
          '<span class="gc-chip">' + fmtPower(spec) + ' kW</span>' +
          '<span class="gc-chip">' + fmtWeight(spec) + ' kg</span>' +
          '<span class="gc-chip">' + fmtDrive(spec) + '</span>' +
          '<span class="gc-chip">' + spec.gears.length + '-speed</span>' +
        '</div>' +
        '<div class="gc-conf">Specs: estimated (public references) — not verified manufacturer data</div>';
      list.appendChild(card);
    });
  }

  function highlightGarage(id) {
    var cards = document.querySelectorAll('.garage-card');
    cards.forEach(function (c) { c.classList.toggle('selected', c.dataset.vehicle === id); });
  }

  // RPM arc on a 2D canvas: sweep from 135deg to 405deg.
  var RPM_ARC = null;
  function drawRpm(canvas, rpm, redline, idle) {
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    var cx = w / 2, cy = h * 0.62, r = w * 0.36;
    var start = Math.PI * 0.75, end = Math.PI * 2.25;
    var frac = Math.max(0, Math.min(1, (rpm - idle) / (redline - idle)));
    // background arc
    ctx.lineWidth = w * 0.055;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(cx, cy, r, start, end); ctx.stroke();
    // redline zone
    var redStart = start + (0.86) * (end - start);
    ctx.strokeStyle = 'rgba(255,80,60,0.5)';
    ctx.beginPath(); ctx.arc(cx, cy, r, redStart, end); ctx.stroke();
    // value arc with gradient hue
    var hue = frac < 0.55 ? 130 : (frac < 0.82 ? 42 : 8);
    ctx.strokeStyle = 'hsl(' + hue + ', 85%, 58%)';
    ctx.beginPath(); ctx.arc(cx, cy, r, start, start + frac * (end - start)); ctx.stroke();
  }

  var UI = {
    preset: PRESETS[0],
    init: function (game) {
      this.game = game;
      buildGarage();

      $('btn-drive').addEventListener('click', function () { game.startDrive(); });
      $('btn-garage').addEventListener('click', function () { game.showPanel('garage'); });
      $('btn-settings').addEventListener('click', function () { game.showPanel('settings'); });
      $('btn-new-world').addEventListener('click', function () { game.randomizeWorld(); });
      $('garage-list').addEventListener('click', function (e) {
        var card = e.target.closest('.garage-card');
        if (!card) return;
        game.selectVehicle(card.dataset.vehicle);
        highlightGarage(card.dataset.vehicle);
      });

      // Settings wiring
      $('set-quality').addEventListener('change', function () { game.setQuality(this.value); });
      $('set-volume').addEventListener('input', function () { game.setVolume(this.value / 100); });
      $('set-mute').addEventListener('change', function () { game.setMuted(this.checked); });
      $('set-invert').addEventListener('change', function () { game.setSteerInvert(this.checked); });
      $('set-assists').addEventListener('change', function () { game.setAssists(this.value); });
      $('set-preset').addEventListener('change', function () { game.applyPreset(this.value); });
      $('btn-reset-save').addEventListener('click', function () { game.resetSave(); });

      // Pause menu
      $('btn-resume').addEventListener('click', function () { game.resume(); });
      $('btn-pause-settings').addEventListener('click', function () { game.togglePauseSettings(); });
      $('btn-restart').addEventListener('click', function () { game.restartDrive(); });
      $('btn-quit-to-menu').addEventListener('click', function () { game.quitToMenu(); });

      RPM_ARC = $('rpm-arc');

      // Touch controls
      this._initTouch(game);
    },

    showMenu: function () {
      $('menu-screen').classList.remove('hidden');
      $('hud').classList.add('hidden');
      $('pause-screen').classList.add('hidden');
    },
    showHUD: function () {
      $('menu-screen').classList.add('hidden');
      $('hud').classList.remove('hidden');
      $('pause-screen').classList.add('hidden');
    },
    showPause: function () {
      $('pause-screen').classList.remove('hidden');
    },
    hidePause: function () {
      $('pause-screen').classList.add('hidden');
    },
    showPanel: function (name) {
      ['info', 'garage', 'settings'].forEach(function (p) {
        var el = $('panel-' + p);
        if (el) el.classList.toggle('hidden', p !== name);
      });
    },

    setSeedLabel: function (seed) { var el = $('world-seed-label'); if (el) el.textContent = 'World seed: ' + seed; },

    syncGarageSelection: function (id) { highlightGarage(id); $('info-name') && this._renderInfo(id); },
    _renderInfo: function (id) {
      var spec = null;
      for (var i = 0; i < DA.VEHICLES.length; i++) if (DA.VEHICLES[i].id === id) spec = DA.VEHICLES[i];
      if (!spec) return;
      $('info-name').textContent = spec.name;
      $('info-class').textContent = spec.class + ' — ' + spec.inspiration;
      $('info-blurb').textContent = spec.blurb;
      $('info-power').textContent = fmtPower(spec) + ' kW';
      $('info-torque').textContent = spec.torque + ' Nm';
      $('info-weight').textContent = fmtWeight(spec) + ' kg';
      $('info-drive').textContent = fmtDrive(spec);
      $('info-gears').textContent = spec.gears.length + '-speed auto';
      $('info-paint').style.background = '#' + ('000000' + spec.paint.toString(16)).slice(-6);
    },

    syncSettings: function (state) {
      $('set-quality').value = state.quality;
      $('set-volume').value = Math.round(state.volume * 100);
      $('set-mute').checked = !!state.muted;
      $('set-invert').checked = !!state.steerInvert;
      $('set-assists').value = state.assists;
      $('set-preset').value = state.preset;
    },

    setPresetHudClass: function (cls) {
      var hud = $('hud');
      hud.classList.remove('hud-normal', 'hud-compact', 'hud-racing');
      hud.classList.add(cls);
    },

    updateHUD: function (s) {
      // s: {speedKmh, gear, rpm, redline, idle, offroad, damage, fps, presetDebug, debugLines, paused}
      $('hud-speed').textContent = Math.round(s.speedKmh);
      $('hud-gear').textContent = s.gear;
      if (RPM_ARC) drawRpm(RPM_ARC, s.rpm, s.redline, s.idle);
      $('hud-preset').textContent = s.presetLabel || '';
      $('offroad-badge').classList.toggle('hidden', !s.offroad);
      var dmg = $('damage-bar');
      if (dmg) {
        dmg.style.width = Math.min(100, s.damage) + '%';
        $('damage-wrap').classList.toggle('hidden', s.damage < 4);
      }
      var dbg = $('debug-overlay');
      if (dbg) {
        dbg.classList.toggle('hidden', !s.debug);
        if (s.debug && s.debugLines) dbg.textContent = s.debugLines;
      }
    },

    toast: function (msg) {
      var el = $('toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden');
      el.classList.add('show');
      var self = this;
      clearTimeout(this._toastT);
      this._toastT = setTimeout(function () { el.classList.remove('show'); }, 2600);
    },

    _initTouch: function (game) {
      var isTouch = (typeof window !== 'undefined') && (('ontouchstart' in window) || navigator.maxTouchPoints > 0);
      var wrap = $('touch-controls');
      if (!wrap) return;
      if (!isTouch) { wrap.classList.add('hidden'); return; }
      wrap.classList.remove('hidden');
      var steerZone = $('touch-steer');
      var steerState = { active: false, startX: 0, value: 0 };
      var touchState = { throttle: 0, brake: 0, steer: 0, handbrake: false };

      function push() { game.setTouchState({ throttle: touchState.throttle, brake: touchState.brake, steer: touchState.steer, handbrake: false }); }

      steerZone.addEventListener('pointerdown', function (e) {
        steerZone.setPointerCapture(e.pointerId);
        steerState.active = true; steerState.startX = e.clientX;
      });
      steerZone.addEventListener('pointermove', function (e) {
        if (!steerState.active) return;
        var dx = e.clientX - steerState.startX;
        touchState.steer = Math.max(-1, Math.min(1, dx / 90));
        push();
      });
      var endSteer = function () { steerState.active = false; touchState.steer = 0; push(); };
      steerZone.addEventListener('pointerup', endSteer);
      steerZone.addEventListener('pointercancel', endSteer);

      function holdBtn(id, on, off) {
        var el = $(id);
        el.addEventListener('pointerdown', function (e) { e.preventDefault(); el.setPointerCapture(e.pointerId); on(); push(); }, { passive: false });
        var release = function () { off(); push(); };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        el.addEventListener('pointerleave', release);
      }
      holdBtn('touch-gas', function () { touchState.throttle = 1; }, function () { touchState.throttle = 0; });
      holdBtn('touch-brake', function () { touchState.brake = 1; }, function () { touchState.brake = 0; });
    }
  };

  DA.UI = UI;
})();
