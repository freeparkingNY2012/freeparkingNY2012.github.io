/*
 * Drive America — fixed-timestep loop + event bus (Task 2.5).
 * Pure logic (no DOM) so it is Node-testable.
 * Requirement IDs: SYS-16.06, PHY-6.15, OPT-7.15.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  // Fixed-timestep accumulator. `onFixed(dt)` runs 0..maxSteps times per frame;
  // `onRender(alpha)` interpolates for presentation.
  function FixedLoop(opts) {
    opts = opts || {};
    this.fixedDt = opts.fixedDt || (1 / 120);
    this.maxSteps = opts.maxSteps || 8;
    this.accumulator = 0;
    this.time = 0;
    this.onFixed = opts.onFixed || function () {};
    this.onRender = opts.onRender || function () {};
  }
  FixedLoop.prototype.frame = function (frameDt) {
    if (!(frameDt > 0)) frameDt = this.fixedDt;
    if (frameDt > 0.25) frameDt = 0.25; // tab-switch clamp
    this.accumulator += frameDt;
    var steps = 0;
    while (this.accumulator >= this.fixedDt && steps < this.maxSteps) {
      this.onFixed(this.fixedDt);
      this.accumulator -= this.fixedDt;
      this.time += this.fixedDt;
      steps++;
    }
    if (steps === this.maxSteps) this.accumulator = 0; // drop backlog
    this.onRender(this.accumulator / this.fixedDt);
    return steps;
  };

  function EventBus() { this._map = Object.create(null); }
  EventBus.prototype.on = function (ev, fn) {
    (this._map[ev] || (this._map[ev] = [])).push(fn);
    var self = this;
    return function () { self.off(ev, fn); };
  };
  EventBus.prototype.off = function (ev, fn) {
    var list = this._map[ev]; if (!list) return;
    var i = list.indexOf(fn); if (i >= 0) list.splice(i, 1);
  };
  EventBus.prototype.emit = function (ev, payload) {
    var list = this._map[ev]; if (!list) return;
    for (var i = 0; i < list.length; i++) list[i](payload);
  };

  DA.FixedLoop = FixedLoop;
  DA.EventBus = EventBus;
})();
