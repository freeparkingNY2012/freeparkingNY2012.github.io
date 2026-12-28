// Drive America — main entry and orchestration.
// The boot sequence is intentionally minimal at this stage; it validates the
// environment and shows a loading screen. Game systems are wired in as their
// atomic tasks complete (see TASKS.md).
DA.main = (function () {
  "use strict";

  function boot() {
    var root = document.getElementById("da-root");
    if (!root) return;

    if (!DA.game) DA.game = {};
    DA.game.emitter = DA.game.emitter || new DA.events.Emitter();
    DA.game.config = DA.game.config || new DA.config.Config();

    var bootEl = document.createElement("div");
    bootEl.id = "da-boot";
    bootEl.innerHTML =
      '<h1>Drive America</h1>' +
      '<div class="sub">Procedural American Open Road</div>' +
      '<div class="bar"><div class="bar-fill" id="da-boot-fill"></div></div>' +
      '<div class="status" id="da-boot-status">Starting…</div>';
    root.appendChild(bootEl);

    var fill = document.getElementById("da-boot-fill");
    var status = document.getElementById("da-boot-status");

    function setProgress(pct, label) {
      fill.style.width = pct + "%";
      if (label) status.textContent = label;
    }

    setProgress(10, "Loading core systems…");

    // Core systems are already bundled; advance through boot milestones.
    setProgress(40, "Initializing configuration…");

    setProgress(70, "Preparing world…");
    // World generation, rendering, and gameplay enter as their tasks complete.

    setProgress(100, "Ready");
    // Keep the boot screen visible until the first game screen replaces it.
    DA.game.root = root;
    DA.game.bootElement = bootEl;
    DA.game.emitter.emit("boot:ready", { version: DA.version });
  }

  DA.boot = boot;
  return { boot: boot };
})();
