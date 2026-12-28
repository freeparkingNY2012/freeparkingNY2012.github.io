// DRIVE AMERICA — game/persist.js
// Versioned persistence scaffold over IndexedDB. Settings, seeds, vehicle selection. (SYS-006)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.persist = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SCHEMA_VERSION = 1;
  const DB_NAME = 'driveamerica';
  const STORE = 'kv';

  function available() { return typeof indexedDB !== 'undefined'; }

  function open() {
    return new Promise(function (resolve, reject) {
      if (!available()) return reject(new Error('indexeddb-unavailable'));
      const req = indexedDB.open(DB_NAME, SCHEMA_VERSION);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  async function get(key, fallback) {
    try {
      const db = await open();
      const tx = db.transaction(STORE, 'readonly');
      const v = await tx.objectStore(STORE).get(key);
      db.close();
      return v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  }

  async function set(key, value) {
    try {
      const db = await open();
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      await tx.done;
      db.close();
      return true;
    } catch (e) { return false; }
  }

  return { SCHEMA_VERSION: SCHEMA_VERSION, available: available, get: get, set: set };
});
