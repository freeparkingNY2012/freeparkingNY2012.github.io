// Drive America — main menu (task 6.1.2.1).
// Menu navigation by keyboard, controller, and touch; entries for
// garage, settings, performance, and continue. No gameplay here.
// DOM access is injected, keeping the module testable.
DA.ui_menu = (function () {
  "use strict";

  // Default menu entries. `target` names the screen each entry launches.
  const DEFAULT_ENTRIES = [
    { id: "continue", label: "Continue", target: "world_entry", requiresSave: true },
    { id: "garage", label: "Garage", target: "garage" },
    { id: "settings", label: "Settings", target: "settings" },
    { id: "performance", label: "Performance", target: "performance" },
  ];

  const DEFAULTS = {
    entries: null,           // defaults to DEFAULT_ENTRIES
    repeatDelay: 0.25,       // seconds between repeated nav inputs
  };

  // Create a main menu controller.
  // opts: { params, saveSystem, onLaunch, onFocusChange }
  //   saveSystem: object with load()/save() (DA.core.save SaveSystem)
  //   onLaunch: (entry) => void
  //   onFocusChange: (index) => void
  function createMenu(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const entries = (p.entries && p.entries.length) ? p.entries : DEFAULT_ENTRIES.slice();
    const callbacks = {
      onLaunch: (opts && opts.onLaunch) || null,
      onFocusChange: (opts && opts.onFocusChange) || null,
    };
    const saveSystem = (opts && opts.saveSystem) || null;

    const state = {
      entries,
      focusedIndex: 0,
      visible: true,
      launched: false,
      lastInputTime: -1e9, // no input yet; avoids throttling the first nav
      saveData: null,
      saveAvailable: false,
    };

    // Load save data for the continue entry.
    function refreshSave() {
      if (!saveSystem || typeof saveSystem.load !== "function") {
        state.saveAvailable = false;
        state.saveData = null;
        return;
      }
      const data = saveSystem.load();
      state.saveData = data || null;
      state.saveAvailable = !!data;
    }
    refreshSave();

    // Move focus by a delta, clamped to the entry list.
    function moveFocus(delta) {
      const n = state.entries.length;
      if (!n) return -1;
      const next = (state.focusedIndex + delta + n) % n;
      state.focusedIndex = next;
      if (callbacks.onFocusChange) callbacks.onFocusChange(next);
      return next;
    }

    // Select (activate) the focused entry. Returns the entry launched,
    // or null when the entry is unavailable (e.g. continue without a
    // save) or the menu is hidden.
    function select() {
      if (!state.visible || state.launched) return null;
      const entry = state.entries[state.focusedIndex];
      if (!entry) return null;
      if (entry.requiresSave && !state.saveAvailable) return null;
      state.launched = true;
      if (callbacks.onLaunch) callbacks.onLaunch(entry);
      return entry;
    }

    // Keyboard input: ArrowUp/W, ArrowDown/S, Enter/Space.
    function handleKey(key, now) {
      if (!state.visible) return null;
      if (key === "ArrowUp" || key === "w" || key === "W") {
        if (now != null && now - state.lastInputTime < p.repeatDelay) return null;
        state.lastInputTime = now || 0;
        return moveFocus(-1);
      }
      if (key === "ArrowDown" || key === "s" || key === "S") {
        if (now != null && now - state.lastInputTime < p.repeatDelay) return null;
        state.lastInputTime = now || 0;
        return moveFocus(1);
      }
      if (key === "Enter" || key === " ") {
        return select() ? state.focusedIndex : null;
      }
      return null;
    }

    // Controller input: dpad directions and A button.
    function handleController(input, now) {
      if (!state.visible) return null;
      if (input === "up" || input === "down") {
        if (now != null && now - state.lastInputTime < p.repeatDelay) return null;
        state.lastInputTime = now || 0;
        return moveFocus(input === "down" ? 1 : -1);
      }
      if (input === "a" || input === "confirm") {
        return select() ? state.focusedIndex : null;
      }
      return null;
    }

    // Touch input: tap on an entry index activates it; tap on empty
    // areas moves focus.
    function handleTouch(event, now) {
      if (!state.visible) return null;
      const index = event && event.index != null ? event.index : null;
      if (index == null) return null;
      if (index >= 0 && index < state.entries.length) {
        state.focusedIndex = index;
        if (callbacks.onFocusChange) callbacks.onFocusChange(index);
        if (now != null) state.lastInputTime = now;
        return select() ? index : null;
      }
      return null;
    }

    // Render the menu into a document-like target. Marks the focused
    // entry as active. Returns the rendered entry ids.
    function render(target) {
      if (!state.visible) return [];
      const doc = target && target.document ? target.document : target;
      if (!doc || !doc.querySelectorAll) return state.entries.map((e) => e.id);
      const rendered = [];
      state.entries.forEach((entry, i) => {
        const el = doc.querySelectorAll("[data-menu-entry='" + entry.id + "']");
        el.forEach((node) => {
          node.classList.toggle("menu-entry-active", i === state.focusedIndex);
          node.classList.toggle("menu-entry-disabled", entry.requiresSave && !state.saveAvailable);
          rendered.push(entry.id);
        });
      });
      return rendered;
    }

    // Show/hide the menu. Hiding clears the launched flag so it can
    // be shown again later.
    function setVisible(visible) {
      state.visible = !!visible;
      if (state.visible) state.launched = false;
      return state.visible;
    }

    // Reset focus and launched state.
    function reset() {
      state.focusedIndex = 0;
      state.launched = false;
      state.lastInputTime = -1e9;
      refreshSave();
    }

    return {
      state,
      params: p,
      callbacks,
      refreshSave,
      moveFocus,
      select,
      handleKey,
      handleController,
      handleTouch,
      render,
      setVisible,
      reset,
    };
  }

  return {
    DEFAULT_ENTRIES,
    DEFAULTS,
    createMenu,
  };
})();
