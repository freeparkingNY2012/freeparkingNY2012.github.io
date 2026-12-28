"use strict";
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadPursuit() {
  const DA = {};
  const sandbox = { DA, Math, console };
  vm.createContext(sandbox);
  for (const f of ["math.js", "rng.js", "pursuit.js"]) {
    const dir = f === "math.js" || f === "rng.js" ? "core" : "traffic";
    const code = fs.readFileSync(path.join(__dirname, "..", "..", "..", "src", dir, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  }
  return DA;
}

const STATE = () => loadPursuit().traffic_pursuit.STATE;

test("pursuit: createPursuit starts in patrol with clean state", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({});
  assert.strictEqual(c.state, STATE().PATROL);
  assert.strictEqual(c.targetId, null);
  assert.strictEqual(c.violation, null);
  assert.strictEqual(c.pursuitTime, 0);
  assert.strictEqual(c.stopTimer, 0);
  assert.strictEqual(c.escapeTimer, 0);
});

test("pursuit: detectViolation flags speeding above the threshold", () => {
  const DA = loadPursuit();
  const { detectViolation } = DA.traffic_pursuit;
  assert.strictEqual(detectViolation({ speed: 80, speedLimit: 55 }), "speeding");
  assert.strictEqual(detectViolation({ speed: 63, speedLimit: 55 }), "speeding"); // exactly +8
  assert.strictEqual(detectViolation({ speed: 62, speedLimit: 55 }), null);
  assert.strictEqual(detectViolation({ speed: 40, speedLimit: 55 }), null);
});

test("pursuit: detectViolation flags collisions", () => {
  const DA = loadPursuit();
  const { detectViolation } = DA.traffic_pursuit;
  assert.strictEqual(detectViolation({ speed: 30, speedLimit: 55, collision: true }), "collision");
  assert.strictEqual(detectViolation({ speed: 30, speedLimit: 55, collision: false }), null);
  assert.strictEqual(detectViolation(null), null);
});

test("pursuit: patrol detects a violation and enters alert", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({});
  const r = DA.traffic_pursuit.step(c, {
    dt: 1 / 60,
    player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
    police: { position: [0, 0, 0] },
  });
  assert.strictEqual(r.state, STATE().ALERT);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.events)), ["alert"]);
  assert.strictEqual(c.violation, "speeding");
  assert.strictEqual(c.targetId, "p1");
});

test("pursuit: alert engages into pursuit after engage time", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({ config: { engageTime: 1.0 } });
  // Violation -> alert.
  DA.traffic_pursuit.step(c, {
    dt: 1 / 60,
    player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
    police: { position: [0, 0, 0] },
  });
  // Run alert timer up to engage time.
  let r = null;
  for (let i = 0; i < 70; i++) {
    r = DA.traffic_pursuit.step(c, {
      dt: 1 / 60,
      player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
      police: { position: [0, 0, 0] },
    });
    if (r.state === STATE().PURSUIT) break;
  }
  assert.strictEqual(r.state, STATE().PURSUIT);
  assert.ok(r.events.includes("engage"));
});

test("pursuit: terminated by player stopping", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({ config: { stopDuration: 2.0 } });
  // Engage quickly.
  DA.traffic_pursuit.step(c, {
    dt: 0.1,
    player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
    police: { position: [0, 0, 0] },
  });
  for (let i = 0; i < 12; i++) {
    DA.traffic_pursuit.step(c, {
      dt: 0.1,
      player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
      police: { position: [0, 0, 0] },
    });
  }
  assert.strictEqual(c.state, STATE().PURSUIT);
  // Player stops; accumulate stop duration.
  let r = null;
  for (let i = 0; i < 30; i++) {
    r = DA.traffic_pursuit.step(c, {
      dt: 0.1,
      player: { id: "p1", speed: 5, speedLimit: 55, position: [0, 0, 0] },
      police: { position: [0, 0, 0] },
    });
    if (r.state === STATE().TERMINATED) break;
  }
  assert.strictEqual(r.state, STATE().TERMINATED);
  assert.ok(r.events.includes("stopped"));
});

test("pursuit: terminated by escape distance", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({ config: { escapeDistance: 500, escapeDuration: 1.0 } });
  DA.traffic_pursuit.step(c, {
    dt: 0.1,
    player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
    police: { position: [0, 0, 0] },
  });
  for (let i = 0; i < 12; i++) {
    DA.traffic_pursuit.step(c, {
      dt: 0.1,
      player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
      police: { position: [0, 0, 0] },
    });
  }
  assert.strictEqual(c.state, STATE().PURSUIT);
  // Player far away for the escape duration.
  let r = null;
  for (let i = 0; i < 20; i++) {
    r = DA.traffic_pursuit.step(c, {
      dt: 0.1,
      player: { id: "p1", speed: 90, speedLimit: 55, position: [600, 0, 0] },
      police: { position: [0, 0, 0] },
    });
    if (r.state === STATE().TERMINATED) break;
  }
  assert.strictEqual(r.state, STATE().TERMINATED);
  assert.ok(r.events.includes("escaped"));
});

test("pursuit: terminated by hard timeout", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({ config: { maxPursuitTime: 5.0 } });
  DA.traffic_pursuit.step(c, {
    dt: 0.1,
    player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
    police: { position: [0, 0, 0] },
  });
  for (let i = 0; i < 12; i++) {
    DA.traffic_pursuit.step(c, {
      dt: 0.1,
      player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
      police: { position: [0, 0, 0] },
    });
  }
  let r = null;
  for (let i = 0; i < 70; i++) {
    r = DA.traffic_pursuit.step(c, {
      dt: 0.1,
      player: { id: "p1", speed: 60, speedLimit: 55, position: [100, 0, 0] },
      police: { position: [0, 0, 0] },
    });
    if (r.state === STATE().TERMINATED) break;
  }
  assert.strictEqual(r.state, STATE().TERMINATED);
  assert.ok(r.events.includes("timeout"));
});

test("pursuit: terminated state is terminal", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({});
  // Force into terminated via timeout.
  c.state = STATE().PURSUIT;
  c.pursuitTime = 1000;
  const r = DA.traffic_pursuit.step(c, {
    dt: 0.1,
    player: { id: "p1", speed: 90, speedLimit: 55, position: [0, 0, 0] },
    police: { position: [0, 0, 0] },
  });
  assert.strictEqual(r.state, STATE().TERMINATED);
  // Further steps stay terminated even with continued violations.
  const r2 = DA.traffic_pursuit.step(c, {
    dt: 0.1,
    player: { id: "p1", speed: 120, speedLimit: 55, position: [0, 0, 0] },
    police: { position: [0, 0, 0] },
  });
  assert.strictEqual(r2.state, STATE().TERMINATED);
});

test("pursuit: update moves the police vehicle toward the player", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({ config: { engageTime: 0.1 } });
  const police = { position: [0, 0, 0], heading: 0, speed: 0 };
  const player = { id: "p1", speed: 90, speedLimit: 55, position: [100, 0, 0] };
  // Engage: alert then pursuit in one update call sequence.
  for (let i = 0; i < 20; i++) {
    const r = DA.traffic_pursuit.update(c, police, player, 1 / 60);
    if (r.state === STATE().PURSUIT) break;
  }
  assert.strictEqual(c.state, STATE().PURSUIT);
  const before = police.position.slice();
  const r = DA.traffic_pursuit.update(c, police, player, 1 / 60);
  assert.ok(r.moved, "police moved during pursuit");
  const moved = Math.hypot(police.position[0] - before[0], police.position[2] - before[2]);
  assert.ok(moved > 0, "position advanced: " + moved);
  assert.ok(police.position[0] > before[0], "closing on player");
});

test("pursuit: chase vector scales speed with the player", () => {
  const DA = loadPursuit();
  const { chaseVector } = DA.traffic_pursuit;
  const slow = chaseVector({ position: [0, 0, 0] }, { position: [100, 0, 0], speed: 20 }, {});
  const fast = chaseVector({ position: [0, 0, 0] }, { position: [100, 0, 0], speed: 100 }, {});
  assert.ok(fast.speed > slow.speed, "faster player -> faster chase");
  assert.ok(fast.speed <= 95 + 1e-9, "speed cap respected");
  assert.ok(Math.abs(slow.direction[0] - 1) < 1e-9, "unit direction");
  // Zero distance returns a safe fallback.
  const same = chaseVector({ position: [5, 0, 5] }, { position: [5, 0, 5] }, {});
  assert.deepStrictEqual(JSON.parse(JSON.stringify(same.direction)), [0, 0]);
});

test("pursuit: reset returns the controller to patrol", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({});
  c.state = STATE().TERMINATED;
  c.pursuitTime = 100;
  DA.traffic_pursuit.reset(c);
  assert.strictEqual(c.state, STATE().PATROL);
  assert.strictEqual(c.pursuitTime, 0);
  assert.strictEqual(c.violation, null);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.history)), []);
});

test("pursuit: state machine is stable across a full lifecycle", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({ config: { maxPursuitTime: 10 } });
  const police = { position: [0, 0, 0], heading: 0 };
  // Violation -> alert -> pursuit -> termination.
  for (let i = 0; i < 1000; i++) {
    const player = i < 500
      ? { id: "p1", speed: 80, speedLimit: 55, position: [100, 0, 0] }
      : { id: "p1", speed: 2, speedLimit: 55, position: [100, 0, 0] };
    DA.traffic_pursuit.update(c, police, player, 1 / 30);
    if (c.state === STATE().TERMINATED) break;
  }
  assert.strictEqual(c.state, STATE().TERMINATED);
  assert.ok(DA.traffic_pursuit.isStable(c), "no flapping transitions");
  // Transition sequence is monotonic: patrol -> alert -> pursuit -> terminated.
  const order = { patrol: 0, alert: 1, pursuit: 2, terminated: 3 };
  for (let i = 1; i < c.history.length; i++) {
    assert.ok(order[c.history[i].to] >= order[c.history[i].from], "monotonic: " + c.history[i].to);
  }
});

test("pursuit: no violation means the patrol stays in patrol", () => {
  const DA = loadPursuit();
  const c = DA.traffic_pursuit.createPursuit({});
  for (let i = 0; i < 100; i++) {
    const r = DA.traffic_pursuit.step(c, {
      dt: 1 / 60,
      player: { id: "p1", speed: 45, speedLimit: 55, position: [0, 0, 0] },
      police: { position: [0, 0, 0] },
    });
    assert.strictEqual(r.state, STATE().PATROL);
  }
  assert.strictEqual(c.pursuitTime, 0);
});
