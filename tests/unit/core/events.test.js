"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function eq(actual, expected) {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)));
}

function loadEvents() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", "core", "events.js"), "utf8");
  vm.runInContext(code, sandbox, { filename: "events.js" });
  return DA.events.Emitter;
}

test("events: handlers receive payloads", () => {
  const Emitter = loadEvents();
  const e = new Emitter();
  let received = null;
  e.on("tick", (p) => { received = p; });
  e.emit("tick", { value: 42 });
  eq(received, { value: 42 });
});

test("events: unsubscribe prevents further delivery", () => {
  const Emitter = loadEvents();
  const e = new Emitter();
  let count = 0;
  const off = e.on("tick", () => { count++; });
  e.emit("tick");
  off();
  e.emit("tick");
  assert.strictEqual(count, 1);
});

test("events: once handlers fire exactly once", () => {
  const Emitter = loadEvents();
  const e = new Emitter();
  let count = 0;
  e.once("go", () => { count++; });
  e.emit("go");
  e.emit("go");
  assert.strictEqual(count, 1);
});

test("events: unsubscribe during emission is safe", () => {
  const Emitter = loadEvents();
  const e = new Emitter();
  const order = [];
  const off = e.on("x", () => { order.push(1); off(); });
  e.on("x", () => { order.push(2); });
  e.emit("x");
  e.emit("x");
  // Copy-on-emit: the second handler is still registered after the first
  // emit (where the first handler unsubscribed), so it fires again.
  eq(order, [1, 2, 2]);
});

test("events: non-function handler is rejected", () => {
  const Emitter = loadEvents();
  const e = new Emitter();
  assert.throws(() => e.on("x", 5), /must be a function/);
});
