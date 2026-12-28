// Drive America — minimal typed-ish event emitter. Pure; DOM-free.
DA.events = (function () {
  "use strict";

  class Emitter {
    constructor() {
      this._handlers = new Map();
    }

    on(type, fn) {
      if (typeof fn !== "function") throw new TypeError("handler must be a function");
      let list = this._handlers.get(type);
      if (!list) {
        list = [];
        this._handlers.set(type, list);
      }
      list.push(fn);
      return () => this.off(type, fn);
    }

    once(type, fn) {
      const off = this.on(type, function (payload) {
        off();
        fn(payload);
      });
      return off;
    }

    off(type, fn) {
      const list = this._handlers.get(type);
      if (!list) return;
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    }

    emit(type, payload) {
      const list = this._handlers.get(type);
      if (!list || list.length === 0) return;
      // Copy to allow handlers to unsubscribe during emission.
      for (const fn of list.slice()) fn(payload);
    }

    clear() {
      this._handlers.clear();
    }
  }

  return { Emitter };
})();
