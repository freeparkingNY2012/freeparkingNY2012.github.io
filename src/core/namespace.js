/*
 * Drive America — namespace bootstrap.
 * Self-creates a global `DA` object usable in browser (window/self) and Node
 * (globalThis) so the same source modules run headless under `tests/`.
 */
;(function () {
  'use strict';
  var root = (typeof self !== 'undefined') ? self
           : (typeof window !== 'undefined') ? window
           : globalThis;
  var DA = root.DA || (root.DA = {});
  DA.VERSION = '0.1.0';
  DA.NAMESPACE_OK = true;
})();
