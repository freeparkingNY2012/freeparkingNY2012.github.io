/*
 * Drive America — boot entry.
 * Wires canvas, resize, the pause-screen mini settings, and kernel errors.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  function boot() {
    var canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    var game = new DA.Game();
    var ok = false;
    try {
      ok = game.init(canvas);
    } catch (err) {
      var el = document.getElementById('fatal-error');
      if (el) {
        el.textContent = 'Drive America failed to start: ' + (err && err.message ? err.message : err);
        el.classList.remove('hidden');
      }
      if (window.console && console.error) console.error(err);
      return;
    }
    window.DA = DA; // debug access
    DA._game = game;

    function resize() {
      if (!game.renderer) return;
      game.renderer.setViewport(window.innerWidth, window.innerHeight);
    }
    window.addEventListener('resize', resize);
    resize();

    // Pause-screen mini settings wiring (same persist path as main settings)
    var pq = document.getElementById('pause-quality');
    var pv = document.getElementById('pause-volume');
    var pm = document.getElementById('pause-mute');
    if (pq) {
      pq.value = game.settings.quality;
      pq.addEventListener('change', function () { game.setQuality(this.value); pq.value = game.settings.quality; });
    }
    if (pv) {
      pv.value = Math.round(game.settings.volume * 100);
      pv.addEventListener('input', function () { game.setVolume(this.value / 100); });
    }
    if (pm) {
      pm.checked = !!game.settings.muted;
      pm.addEventListener('change', function () { game.setMuted(this.checked); });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
