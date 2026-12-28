// Drive America - boot entry point (task 1.1.1 placeholder).
// No network access, no wasm modules, no external resources.
(function () {
  'use strict';
  var BUILD_ID = 'dev';
  var app = document.getElementById('app');
  if (!app) return;
  app.textContent = 'Drive America - boot ok (build ' + BUILD_ID + ')';
})();
