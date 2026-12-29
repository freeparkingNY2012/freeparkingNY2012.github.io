"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadModules() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["catalog.js", "garage.js"]) {
    const dir = f === "catalog.js" ? "vehicle" : "ui";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return { DA };
}

function fakeSave(data) {
  return {
    load: () => data,
    save: (d) => { data = d; },
  };
}

test("garage: catalog lists all vehicles", () => {
  const { DA } = loadModules();
  const cars = DA.vehicle_catalog.list();
  assert.ok(cars.length >= 5);
  for (const c of cars) {
    assert.ok(c.id && c.name && c.category);
    assert.ok(c.specs && Object.keys(c.specs).length > 0);
  }
});

test("garage: vehicles are browsable by category", () => {
  const { DA } = loadModules();
  const { listByCategory, categories } = DA.vehicle_catalog;
  const cats = categories();
  assert.ok(cats.length >= 1);
  for (const cat of cats) {
    const inCat = listByCategory(cat);
    assert.ok(inCat.length > 0, "category has vehicles: " + cat);
    for (const v of inCat) assert.strictEqual(v.category, cat);
  }
  assert.deepStrictEqual(JSON.parse(JSON.stringify(listByCategory("nonexistent"))), []);
});

test("garage: specs carry provenance and confidence", () => {
  const { DA } = loadModules();
  const { PROVENANCE, specTable, getVehicle } = DA.vehicle_catalog;
  const sport = getVehicle("sport");
  assert.ok(sport, "sport exists");
  const table = specTable(sport);
  assert.ok(table.length > 0);
  for (const row of table) {
    assert.ok(["verified", "estimated", "placeholder"].includes(row.provenance));
    assert.ok(["high", "medium", "low", "unknown"].includes(row.confidence));
  }
  // Verified specs get high confidence.
  const power = table.find((r) => r.key === "powerKw");
  assert.strictEqual(power.provenance, PROVENANCE.VERIFIED);
  assert.strictEqual(power.confidence, "high");
});

test("garage: estimated specs are marked as estimated, not verified", () => {
  const { DA } = loadModules();
  const { getVehicle, specTable, PROVENANCE } = DA.vehicle_catalog;
  const classic = getVehicle("classic");
  const mass = specTable(classic).find((r) => r.key === "mass");
  assert.strictEqual(mass.provenance, PROVENANCE.ESTIMATED);
  assert.strictEqual(mass.confidence, "medium");
});

test("garage: navigation moves through the vehicle list", () => {
  const { DA } = loadModules();
  const garage = DA.ui_garage.createGarage({ catalog: DA.vehicle_catalog });
  const total = garage.visibleVehicles().length;
  assert.ok(total > 0);
  garage.moveFocus(1);
  assert.strictEqual(garage.state.focusedIndex, 1);
  garage.moveFocus(1);
  assert.strictEqual(garage.state.focusedIndex, 2);
  // Wrap from last to first.
  garage.state.focusedIndex = total - 1;
  garage.moveFocus(1);
  assert.strictEqual(garage.state.focusedIndex, 0);
});

test("garage: category filtering narrows the list", () => {
  const { DA } = loadModules();
  const garage = DA.ui_garage.createGarage({ catalog: DA.vehicle_catalog });
  const sportCount = DA.vehicle_catalog.listByCategory("sport").length;
  garage.setCategory("sport");
  assert.strictEqual(garage.visibleVehicles().length, sportCount);
  for (const v of garage.visibleVehicles()) assert.strictEqual(v.category, "sport");
  garage.setCategory(null);
  assert.strictEqual(garage.visibleVehicles().length, DA.vehicle_catalog.list().length);
});

test("garage: selection persists via the save system", () => {
  const { DA } = loadModules();
  const save = fakeSave(null);
  const garage = DA.ui_garage.createGarage({
    catalog: DA.vehicle_catalog,
    saveSystem: save,
  });
  garage.selectVehicle("sport");
  assert.strictEqual(garage.state.selectedId, "sport");
  const data = save.load();
  assert.ok(data && data.garage, "save written");
  assert.strictEqual(data.garage.selectedVehicleId, "sport");
  // A new garage restores the persisted selection.
  const garage2 = DA.ui_garage.createGarage({
    catalog: DA.vehicle_catalog,
    saveSystem: save,
  });
  assert.strictEqual(garage2.state.selectedId, "sport");
});

test("garage: selection round-trips through save/load", () => {
  const { DA } = loadModules();
  let data = null;
  const save = { load: () => data, save: (d) => { data = d; } };
  const garage = DA.ui_garage.createGarage({ catalog: DA.vehicle_catalog, saveSystem: save });
  garage.selectVehicle("suv");
  const persisted = save.load();
  data = null;
  const garage2 = DA.ui_garage.createGarage({ catalog: DA.vehicle_catalog, saveSystem: save });
  // No save available: no restored selection.
  assert.strictEqual(garage2.state.selectedId, null);
  data = persisted;
  const garage3 = DA.ui_garage.createGarage({ catalog: DA.vehicle_catalog, saveSystem: save });
  assert.strictEqual(garage3.state.selectedId, "suv");
});

test("garage: keyboard navigation and select", () => {
  const { DA } = loadModules();
  let selected = null;
  const garage = DA.ui_garage.createGarage({
    catalog: DA.vehicle_catalog,
    onSelect: (id) => { selected = id; },
  });
  garage.handleKey("ArrowDown", 0);
  assert.strictEqual(garage.state.focusedIndex, 1);
  garage.handleKey("Enter", 1);
  assert.ok(selected, "selected via keyboard");
  assert.strictEqual(selected, garage.visibleVehicles()[1].id);
});

test("garage: controller navigation and back", () => {
  const { DA } = loadModules();
  let backCalled = 0;
  const garage = DA.ui_garage.createGarage({
    catalog: DA.vehicle_catalog,
    onBack: () => { backCalled++; },
  });
  garage.handleController("down");
  assert.strictEqual(garage.state.focusedIndex, 1);
  garage.handleController("b");
  assert.strictEqual(backCalled, 1);
  garage.handleController("up");
  assert.strictEqual(garage.state.focusedIndex, 0);
});

test("garage: touch selects by index", () => {
  const { DA } = loadModules();
  let selected = null;
  const garage = DA.ui_garage.createGarage({
    catalog: DA.vehicle_catalog,
    onSelect: (id) => { selected = id; },
  });
  const vehicles = garage.visibleVehicles();
  garage.handleTouch({ index: 2 });
  assert.strictEqual(garage.state.focusedIndex, 2);
  assert.strictEqual(selected, vehicles[2].id);
});

test("garage: hidden garage ignores input", () => {
  const { DA } = loadModules();
  let selected = null;
  const garage = DA.ui_garage.createGarage({
    catalog: DA.vehicle_catalog,
    onSelect: (id) => { selected = id; },
  });
  garage.setVisible(false);
  garage.handleKey("Enter", 0);
  assert.strictEqual(selected, null);
  garage.handleController("a");
  assert.strictEqual(selected, null);
});

test("garage: buildView exposes specs with provenance", () => {
  const { DA } = loadModules();
  const garage = DA.ui_garage.createGarage({ catalog: DA.vehicle_catalog });
  garage.selectVehicle("sport");
  const view = garage.buildView();
  assert.strictEqual(view.selected, "sport");
  const sport = view.vehicles.find((v) => v.id === "sport");
  assert.ok(sport.specs.length > 0);
  for (const row of sport.specs) {
    assert.ok(row.provenance && row.confidence);
  }
  assert.strictEqual(sport.selected, true);
});

test("garage: unknown vehicle id does not select", () => {
  const { DA } = loadModules();
  const garage = DA.ui_garage.createGarage({ catalog: DA.vehicle_catalog });
  assert.strictEqual(garage.selectVehicle("nope"), null);
  assert.strictEqual(garage.state.selectedId, null);
});

test("garage: reset clears category and restores save", () => {
  const { DA } = loadModules();
  const save = fakeSave({ garage: { selectedVehicleId: "classic" } });
  const garage = DA.ui_garage.createGarage({ catalog: DA.vehicle_catalog, saveSystem: save });
  garage.setCategory("sport");
  garage.moveFocus(1);
  garage.reset();
  assert.strictEqual(garage.state.category, null);
  assert.strictEqual(garage.state.focusedIndex, 0);
  assert.strictEqual(garage.state.selectedId, "classic");
});

test("garage: default selection picks the first catalog vehicle", () => {
  const { DA } = loadModules();
  const def = DA.vehicle_catalog.defaultSelection();
  const first = DA.vehicle_catalog.list()[0];
  assert.strictEqual(def.vehicleId, first.id);
  assert.strictEqual(def.category, first.category);
});
