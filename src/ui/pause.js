// Drive America — pause menu (task 6.1.6.1).
// Pause states, resume, settings access, quit to menu, and input
// handling. Pausing halts the simulation without quitting; resume
// continues; quit returns to the menu cleanly. DOM access injected.
DA.ui_pause = (function () {
  "use strict";

  const STATE = {
    RUNNING: "running",
    PAUSED: "paused",
    QUITTING: "quitting",
  };

  const DEFAULTS = {
    quitConfirm: true,   // require confirmation before quitting
    quitConfirmInput: "q",
    repeatDelay: 0.25,
  };

  // Create a pause controller.
  // opts: { params, sim (optional simulation with paused/pause()/resume()),
  //         onResume, onQuit, onSettings, onChange }
  function createPause(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const sim = (opts && opts.sim) || null;
    const callbacks = {
      onResume: (opts && opts.onResume) || null,
      onQuit: (opts && opts.onQuit) || null,
      onSettings: (opts && opts.onSettings) || null,
      onChange: (opts && opts.onChange) || null,
    };

    const state = {
      status: STATE.RUNNING,
      visible: false,
      pendingQuit: false,
      lastInputTime: -1e9,
    };

    // Synchronize the simulation's paused flag with our status.
    function syncSim() {
      if (!sim) return;
      if (state.status === STATE.PAUSED) {
        if (typeof sim.pause === "function") sim.pause();
        sim.paused = true;
      } else if (state.status === STATE.RUNNING || state.status === STATE.QUITTING) {
        if (typeof sim.resume === "function") sim.resume();
        sim.paused = false;
      }
    }

    function setStatus(next) {
      if (state.status === next) return false;
      state.status = next;
      syncSim();
      if (callbacks.onChange) callbacks.onChange(next);
      return true;
    }

    // Pause the session: halt the simulation, show the menu.
    function pause() {
      if (state.status !== STATE.RUNNING) return false;
      state.pendingQuit = false;
      state.visible = true;
      setStatus(STATE.PAUSED);
      return true;
    }

    // Resume the session from the pause menu.
    function resume() {
      if (state.status !== STATE.PAUSED) return false;
      state.visible = false;
      state.pendingQuit = false;
      setStatus(STATE.RUNNING);
      if (callbacks.onResume) callbacks.onResume();
      return true;
    }

    // Request quit: confirm (when configured), then quit to menu.
    function requestQuit() {
      if (state.status !== STATE.PAUSED) return false;
      if (p.quitConfirm && !state.pendingQuit) {
        state.pendingQuit = true;
        return "confirm-required";
      }
      state.pendingQuit = false;
      state.visible = false;
      setStatus(STATE.QUITTING);
      if (callbacks.onQuit) callbacks.onQuit();
      return true;
    }

    // Open settings from the pause menu (returns without changing status).
    function openSettings() {
      if (state.status !== STATE.PAUSED) return false;
      if (callbacks.onSettings) callbacks.onSettings();
      return true;
    }

    // Cancel a pending quit confirmation.
    function cancelQuit() {
      state.pendingQuit = false;
      return true;
    }

    // Keyboard input: Escape/P toggles pause, Enter resumes,
    // Q quits (with confirmation), S opens settings.
    function handleKey(key, now) {
      if (state.status === STATE.RUNNING) {
        if (key === "Escape" || key === "p" || key === "P") return pause() ? "paused" : null;
        return null;
      }
      if (state.status !== STATE.PAUSED) return null;
      if (key === "Escape" || key === "Enter") {
        if (state.pendingQuit) return cancelQuit() ? "quit-cancelled" : null;
        return resume() ? "resumed" : null;
      }
      if (key === "q" || key === "Q") {
        const r = requestQuit();
        if (r === "confirm-required") return "quit-confirm";
        if (r === true) return "quit";
        return null;
      }
      if (key === "s" || key === "S") {
        return openSettings() ? "settings" : null;
      }
      return null;
    }

    // Controller input: Back/Start toggles pause, A resumes,
    // B quits, Y opens settings.
    function handleController(input, now) {
      if (state.status === STATE.RUNNING) {
        if (input === "back" || input === "start" || input === "pause") {
          return pause() ? "paused" : null;
        }
        return null;
      }
      if (state.status !== STATE.PAUSED) return null;
      if (input === "a" || input === "confirm") {
        if (state.pendingQuit) return cancelQuit() ? "quit-cancelled" : null;
        return resume() ? "resumed" : null;
      }
      if (input === "b" || input === "back") {
        const r = requestQuit();
        if (r === "confirm-required") return "quit-confirm";
        if (r === true) return "quit";
        return null;
      }
      if (input === "y" || input === "options") {
        return openSettings() ? "settings" : null;
      }
      return null;
    }

    // Touch input: tapping a button id acts like the corresponding action.
    function handleTouch(event) {
      const action = event && event.action ? event.action : null;
      if (!action) return null;
      switch (action) {
        case "resume": return resume() ? "resumed" : null;
        case "quit": {
          const r = requestQuit();
          if (r === "confirm-required") return "quit-confirm";
          return r === true ? "quit" : null;
        }
        case "settings": return openSettings() ? "settings" : null;
        case "confirm-quit": return cancelQuit() ? "quit-cancelled" : null;
        default: return null;
      }
    }

    function isPaused() {
      return state.status === STATE.PAUSED;
    }

    function isQuitting() {
      return state.status === STATE.QUITTING;
    }

    return {
      STATE,
      state,
      callbacks,
      pause,
      resume,
      requestQuit,
      openSettings,
      cancelQuit,
      handleKey,
      handleController,
      handleTouch,
      isPaused,
      isQuitting,
    };
  }

  return {
    STATE,
    DEFAULTS,
    createPause,
  };
})();
