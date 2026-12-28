// DRIVE AMERICA — ui/flow.js
// Game-flow screen state machine: boot → menu → garage → drive → pause → settings.
// Game-first UI, not a website layout (UX-001, UX-002).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.flow = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SCREENS = ['boot', 'menu', 'garage', 'drive', 'pause', 'settings'];

  function createFlow(rootEl, hooks) {
    hooks = hooks || {};
    const screens = {};
    let current = 'boot';

    SCREENS.forEach(function (name) {
      const el = document.createElement('div');
      el.className = 'screen screen-' + name;
      el.style.display = 'none';
      rootEl.appendChild(el);
      screens[name] = el;
    });

    function show(name) {
      if (SCREENS.indexOf(name) < 0) return;
      current = name;
      SCREENS.forEach(function (n) { screens[n].style.display = n === name ? 'flex' : 'none'; });
      if (hooks.onShow) hooks.onShow(name);
    }

    // Build the boot and menu buttons minimally so the flow is navigable.
    function build() {
      screens.boot.innerHTML =
        '<div class="panel"><h1>DRIVE AMERICA</h1>' +
        '<p class="sub">A procedural open-world driving simulator.</p>' +
        '<button data-go="menu" class="btn">Press Start</button></div>';
      screens.menu.innerHTML =
        '<div class="panel"><h2>Main Menu</h2>' +
        '<button data-go="garage" class="btn">Garage</button>' +
        '<button data-go="drive" class="btn">Drive</button>' +
        '<button data-go="settings" class="btn">Settings</button></div>';
      screens.garage.innerHTML =
        '<div class="panel"><h2>Garage</h2><div id="vehicleList" class="vehicle-list"></div>' +
        '<button data-go="drive" class="btn">Select & Drive</button>' +
        '<button data-go="menu" class="btn btn-ghost">Back</button></div>';
      screens.pause.innerHTML =
        '<div class="panel"><h2>Paused</h2>' +
        '<button data-go="drive" class="btn">Resume</button>' +
        '<button data-go="menu" class="btn">Main Menu</button></div>';
      screens.settings.innerHTML =
        '<div class="panel"><h2>Settings</h2><div id="settingsList"></div>' +
        '<button data-go="menu" class="btn">Back</button></div>';

      // wire navigation buttons
      rootEl.querySelectorAll('[data-go]').forEach(function (b) {
        b.addEventListener('click', function () { show(b.getAttribute('data-go')); });
      });
    }

    function vehicleListEl() { return screens.garage.querySelector('#vehicleList'); }
    function settingsListEl() { return screens.settings.querySelector('#settingsList'); }

    return { show: show, build: build, current: function () { return current; }, screens: screens, vehicleListEl: vehicleListEl, settingsListEl: settingsListEl };
  }

  return { createFlow: createFlow, SCREENS: SCREENS };
});
