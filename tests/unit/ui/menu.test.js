"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadMenu() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "ui", "menu.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "menu.js" });
  return DA.ui_menu;
}

// Minimal fake save system.
function fakeSave(data) {
  return {
    load: () => data,
    save: (d) => { data = d; },
  };
}

// Document-like target with classList-capable nodes.
function fakeDoc() {
  const nodes = {};
  function makeNode(id) {
    return {
      id,
      classes: new Set(),
      classList: {
        toggle(cls, on) { if (on) nodes[id].classes.add(cls); else nodes[id].classes.delete(cls); },
        has(cls) { return nodes[id].classes.has(cls); },
      },
    };
  }
  for (const id of ["continue", "garage", "settings", "performance"]) {
    nodes[id] = makeNode(id);
  }
  return {
    querySelectorAll(sel) {
      const id = sel.match(/data-menu-entry='([^']+)'/)[1];
      return [nodes[id]];
    },
    nodes,
  };
}

test("menu: default entries cover garage, settings, performance, continue", () => {
  const mod = loadMenu();
  const ids = mod.DEFAULT_ENTRIES.map((e) => e.id);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ids.sort())),
    JSON.parse(JSON.stringify(["continue", "garage", "performance", "settings"])));
});

test("menu: keyboard navigation wraps and clamps", () => {
  const mod = loadMenu();
  const menu = mod.createMenu({});
  assert.strictEqual(menu.state.focusedIndex, 0);
  menu.handleKey("ArrowDown", 0);
  assert.strictEqual(menu.state.focusedIndex, 1);
  menu.handleKey("ArrowDown", 1);
  assert.strictEqual(menu.state.focusedIndex, 2);
  menu.handleKey("ArrowUp", 2);
  assert.strictEqual(menu.state.focusedIndex, 1);
  // Wrap from last to first.
  menu.state.focusedIndex = mod.DEFAULT_ENTRIES.length - 1;
  menu.handleKey("ArrowDown", 3);
  assert.strictEqual(menu.state.focusedIndex, 0);
  menu.state.focusedIndex = 0;
  menu.handleKey("ArrowUp", 4);
  assert.strictEqual(menu.state.focusedIndex, mod.DEFAULT_ENTRIES.length - 1);
});

test("menu: keyboard W/S and Enter work", () => {
  const mod = loadMenu();
  let launched = null;
  const menu = mod.createMenu({ onLaunch: (e) => { launched = e; } });
  menu.handleKey("w", 0);
  assert.strictEqual(menu.state.focusedIndex, 3); // continue
  menu.handleKey("s", 1);
  assert.strictEqual(menu.state.focusedIndex, 0);
  menu.handleKey("ArrowDown", 2);
  assert.strictEqual(menu.state.focusedIndex, 1); // garage
  menu.handleKey("Enter", 3);
  assert.ok(launched, "Enter launches");
  assert.strictEqual(launched.id, "garage");
});

test("menu: controller navigation and confirm", () => {
  const mod = loadMenu();
  const menu = mod.createMenu({});
  menu.handleController("down", 0);
  assert.strictEqual(menu.state.focusedIndex, 1);
  menu.handleController("up", 1);
  assert.strictEqual(menu.state.focusedIndex, 0);
  menu.handleController("down", 2);
  menu.handleController("down", 3);
  assert.strictEqual(menu.state.focusedIndex, 2);
  // confirm launches
  let launched = null;
  menu.callbacks.onLaunch = (e) => { launched = e; };
  menu.handleController("a", 4);
  assert.ok(launched, "controller confirm launches");
  assert.strictEqual(launched.id, "settings");
});

test("menu: touch input activates entries", () => {
  const mod = loadMenu();
  let launched = null;
  const menu = mod.createMenu({ onLaunch: (e) => { launched = e; } });
  menu.handleTouch({ index: 2 }, 0);
  assert.ok(launched, "touch launches");
  assert.strictEqual(launched.id, "settings");
  assert.strictEqual(menu.state.focusedIndex, 2);
});

test("menu: continue without save does not launch", () => {
  const mod = loadMenu();
  let launched = null;
  const menu = mod.createMenu({ saveSystem: fakeSave(null), onLaunch: (e) => { launched = e; } });
  assert.strictEqual(menu.state.saveAvailable, false);
  menu.state.focusedIndex = 0; // continue
  const r = menu.handleKey("Enter", 0);
  assert.strictEqual(r, null);
  assert.strictEqual(launched, null);
});

test("menu: continue with save data loads and launches", () => {
  const mod = loadMenu();
  let launched = null;
  const save = fakeSave({ slot: "slot1", payload: { progress: 42 } });
  const menu = mod.createMenu({ saveSystem: save, onLaunch: (e) => { launched = e; } });
  assert.strictEqual(menu.state.saveAvailable, true);
  assert.strictEqual(menu.state.saveData.payload.progress, 42);
  menu.handleKey("Enter", 0);
  assert.ok(launched, "launched with save");
  assert.strictEqual(launched.id, "continue");
});

test("menu: refreshSave picks up newly available saves", () => {
  const mod = loadMenu();
  let data = null;
  const save = { load: () => data, save: (d) => { data = d; } };
  const menu = mod.createMenu({ saveSystem: save });
  assert.strictEqual(menu.state.saveAvailable, false);
  data = { slot: "slot1" };
  menu.refreshSave();
  assert.strictEqual(menu.state.saveAvailable, true);
});

test("menu: missing save system disables continue", () => {
  const mod = loadMenu();
  const menu = mod.createMenu({});
  assert.strictEqual(menu.state.saveAvailable, false);
  menu.state.focusedIndex = 0;
  assert.strictEqual(menu.select(), null);
});

test("menu: launch fires the callback with the entry", () => {
  const mod = loadMenu();
  const launched = [];
  const menu = mod.createMenu({ onLaunch: (e) => launched.push(e.id) });
  menu.handleKey("ArrowDown", 0);
  menu.handleKey("Enter", 1);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(launched)), ["garage"]);
});

test("menu: focus change callback fires on navigation", () => {
  const mod = loadMenu();
  const focus = [];
  const menu = mod.createMenu({ onFocusChange: (i) => focus.push(i) });
  menu.handleKey("ArrowDown", 0);
  menu.handleKey("ArrowDown", 1);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(focus)), [1, 2]);
});

test("menu: repeat delay throttles rapid navigation", () => {
  const mod = loadMenu();
  const menu = mod.createMenu({});
  menu.handleKey("ArrowDown", 0);
  const r = menu.handleKey("ArrowDown", 0.1); // within repeatDelay
  assert.strictEqual(r, null);
  assert.strictEqual(menu.state.focusedIndex, 1);
  const r2 = menu.handleKey("ArrowDown", 0.3); // after delay
  assert.strictEqual(r2, 2);
});

test("menu: hidden menu ignores input", () => {
  const mod = loadMenu();
  let launched = null;
  const menu = mod.createMenu({ onLaunch: (e) => { launched = e; } });
  menu.setVisible(false);
  menu.handleKey("ArrowDown", 0);
  assert.strictEqual(menu.state.focusedIndex, 0);
  assert.strictEqual(menu.handleKey("Enter", 1), null);
  assert.strictEqual(launched, null);
});

test("menu: show after launch resets the launched flag", () => {
  const mod = loadMenu();
  let launched = null;
  const menu = mod.createMenu({ saveSystem: fakeSave({ slot: "s1" }), onLaunch: (e) => { launched = e; } });
  menu.handleKey("Enter", 0);
  assert.ok(launched, "first launch");
  menu.setVisible(false);
  menu.setVisible(true);
  assert.strictEqual(menu.state.launched, false);
  launched = null;
  menu.handleKey("Enter", 2);
  assert.ok(launched, "second launch after re-show");
});

test("menu: render marks the focused entry active", () => {
  const mod = loadMenu();
  const menu = mod.createMenu({});
  const doc = fakeDoc();
  menu.handleKey("ArrowDown", 0);
  const rendered = menu.render(doc);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rendered)),
    JSON.parse(JSON.stringify(["continue", "garage", "settings", "performance"])));
  assert.strictEqual(doc.nodes.continue.classes.has("menu-entry-active"), false);
  assert.strictEqual(doc.nodes.garage.classes.has("menu-entry-active"), true);
});

test("menu: render marks continue disabled without a save", () => {
  const mod = loadMenu();
  const menu = mod.createMenu({ saveSystem: fakeSave(null) });
  const doc = fakeDoc();
  menu.render(doc);
  assert.strictEqual(doc.nodes.continue.classes.has("menu-entry-disabled"), true);
  assert.strictEqual(doc.nodes.garage.classes.has("menu-entry-disabled"), false);
});

test("menu: reset restores initial focus and reloads save", () => {
  const mod = loadMenu();
  let data = { slot: "s1" };
  const save = { load: () => data, save: (d) => { data = d; } };
  const menu = mod.createMenu({ saveSystem: save });
  menu.handleKey("ArrowDown", 0);
  menu.handleKey("ArrowDown", 1);
  data = null;
  menu.reset();
  assert.strictEqual(menu.state.focusedIndex, 0);
  assert.strictEqual(menu.state.launched, false);
  assert.strictEqual(menu.state.saveAvailable, false);
});
