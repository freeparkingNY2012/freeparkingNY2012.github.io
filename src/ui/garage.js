// Drive America — garage and vehicle selection (task 6.1.3.1).
// Browsable vehicle list by category, spec display with provenance and
// confidence, and selection persistence via the save system. DOM
// access is injected, keeping the module testable.
DA.ui_garage = (function () {
  "use strict";

  const DEFAULTS = {
    onSelect: null,       // (vehicleId) => void
    onBack: null,        // () => void
  };

  // Create a garage controller.
  // opts: { catalog (DA.vehicle_catalog), saveSystem, params,
  //         onSelect, onBack }
  function createGarage(opts) {
    const p = Object.assign({}, DEFAULTS, (opts && opts.params) || {});
    const catalog = (opts && opts.catalog) || null;
    const saveSystem = (opts && opts.saveSystem) || null;
    const callbacks = {
      onSelect: (opts && opts.onSelect) || p.onSelect || null,
      onBack: (opts && opts.onBack) || p.onBack || null,
    };

    const state = {
      category: null,      // null = all categories
      focusedIndex: 0,
      selectedId: null,
      visible: true,
    };

    // All vehicles in the current view (all or one category).
    function visibleVehicles() {
      if (!catalog) return [];
      if (state.category == null) return catalog.list();
      return catalog.listByCategory(state.category);
    }

    // Persist and restore the selected vehicle via the save system.
    function persistSelection(vehicleId) {
      if (!saveSystem || typeof saveSystem.save !== "function") return false;
      try {
        const existing = saveSystem.load() || {};
        const payload = Object.assign({}, existing, { garage: { selectedVehicleId: vehicleId } });
        saveSystem.save(payload);
        return true;
      } catch (e) {
        return false;
      }
    }

    function restoreSelection() {
      if (!saveSystem || typeof saveSystem.load !== "function") return null;
      const data = saveSystem.load();
      if (!data || !data.garage) return null;
      return data.garage.selectedVehicleId || null;
    }

    function setCategory(category) {
      state.category = category;
      state.focusedIndex = 0;
    }

    function moveFocus(delta) {
      const vehicles = visibleVehicles();
      if (!vehicles.length) return -1;
      const next = (state.focusedIndex + delta + vehicles.length) % vehicles.length;
      state.focusedIndex = next;
      return next;
    }

    function selectFocused() {
      if (!state.visible) return null;
      const vehicles = visibleVehicles();
      const vehicle = vehicles[state.focusedIndex];
      if (!vehicle) return null;
      state.selectedId = vehicle.id;
      persistSelection(vehicle.id);
      if (callbacks.onSelect) callbacks.onSelect(vehicle.id);
      return vehicle;
    }

    function selectVehicle(id) {
      const vehicle = catalog ? catalog.getVehicle(id) : null;
      if (!vehicle) return null;
      state.selectedId = id;
      persistSelection(id);
      if (callbacks.onSelect) callbacks.onSelect(id);
      return vehicle;
    }

    // Keyboard navigation.
    function handleKey(key, now) {
      if (!state.visible) return null;
      if (key === "ArrowUp" || key === "w" || key === "W") {
        return moveFocus(-1);
      }
      if (key === "ArrowDown" || key === "s" || key === "S") {
        return moveFocus(1);
      }
      if (key === "Enter") {
        return selectFocused() ? state.focusedIndex : null;
      }
      if (key === "Escape" || key === "Backspace") {
        if (callbacks.onBack) callbacks.onBack();
        return null;
      }
      return null;
    }

    // Controller navigation.
    function handleController(input) {
      if (!state.visible) return null;
      if (input === "up") return moveFocus(-1);
      if (input === "down") return moveFocus(1);
      if (input === "a" || input === "confirm") {
        return selectFocused() ? state.focusedIndex : null;
      }
      if (input === "b" || input === "back") {
        if (callbacks.onBack) callbacks.onBack();
        return null;
      }
      return null;
    }

    // Touch: tap an index to select it.
    function handleTouch(event) {
      if (!state.visible) return null;
      const index = event && event.index != null ? event.index : null;
      if (index == null) return null;
      const vehicles = visibleVehicles();
      if (index < 0 || index >= vehicles.length) return null;
      state.focusedIndex = index;
      return selectFocused() ? index : null;
    }

    // Build the display model: category list plus the current vehicle
    // grid with spec tables and provenance.
    function buildView() {
      const vehicles = visibleVehicles();
      return {
        category: state.category,
        categories: catalog ? catalog.categories() : [],
        vehicles: vehicles.map((v, i) => ({
          id: v.id,
          name: v.name,
          category: v.category,
          focused: i === state.focusedIndex,
          selected: v.id === state.selectedId,
          specs: catalog ? catalog.specTable(v) : [],
        })),
        selected: state.selectedId,
      };
    }

    function render(target) {
      // Rendering is delegated to the caller's DOM; the view model is
      // the source of truth. Confirm the view can be built.
      return buildView().vehicles.map((v) => v.id);
    }

    function setVisible(visible) {
      state.visible = !!visible;
    }

    function reset() {
      state.category = null;
      state.focusedIndex = 0;
      state.selectedId = restoreSelection();
    }

    // Initialize from persisted selection.
    reset();

    return {
      state,
      callbacks,
      visibleVehicles,
      persistSelection,
      restoreSelection,
      setCategory,
      moveFocus,
      selectFocused,
      selectVehicle,
      handleKey,
      handleController,
      handleTouch,
      buildView,
      render,
      setVisible,
      reset,
    };
  }

  return {
    DEFAULTS,
    createGarage,
  };
})();
