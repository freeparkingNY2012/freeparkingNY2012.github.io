/*
 * Drive America — versioned localStorage persistence (Task 2.4).
 * Requirement IDs: SYS-13.01..SYS-13.10, UX-9.12.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window : globalThis;
  var DA = root.DA || (root.DA = {});

  var KEY = 'drive-america/save/v1';
  var SCHEMA = 1;

  function read() {
    try {
      if (typeof localStorage === 'undefined') return null;
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (data.schema !== SCHEMA) return migrate(data);
      return data;
    } catch (e) { return null; }
  }

  function migrate(data) {
    // Forward migration hook; current schema is v1.
    if (!data || data.schema == null) {
      return { schema: SCHEMA, profiles: {}, settings: {}, version: DA.VERSION };
    }
    return data;
  }

  function write(data) {
    try {
      if (typeof localStorage === 'undefined') return false;
      data.schema = SCHEMA;
      data.version = DA.VERSION;
      data.savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) { return false; }
  }

  var Storage = {
    SCHEMA: SCHEMA,
    loadAll: function () { return read() || { schema: SCHEMA, profiles: {}, settings: {}, version: DA.VERSION }; },
    saveAll: function (data) { return write(data); },
    getSettings: function () {
      var d = read(); return (d && d.settings) ? d.settings : {};
    },
    setSettings: function (settings) {
      var d = read() || { schema: SCHEMA, profiles: {}, settings: {}, version: DA.VERSION };
      d.settings = settings;
      return write(d);
    },
    getProfile: function (id) {
      var d = read(); return (d && d.profiles && d.profiles[id]) ? d.profiles[id] : null;
    },
    setProfile: function (id, profile) {
      var d = read() || { schema: SCHEMA, profiles: {}, settings: {}, version: DA.VERSION };
      d.profiles[id] = profile;
      return write(d);
    },
    clear: function () { try { localStorage.removeItem(KEY); } catch (e) {} }
  };

  DA.Storage = Storage;
})();
