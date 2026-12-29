// Tests for src/traffic/intersections.js (task 5.1.3.1). Requirements: WRL-0039, WRL-0040.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../../../src/traffic/intersections.js';

const N = 0, E = 90, S = 180, W = 270;
const fourWay = (control = 'stop') => X.createIntersection({
  id: 'test-4way',
  approaches: [
    { id: 'N', bearing: N, control },
    { id: 'E', bearing: E, control },
    { id: 'S', bearing: S, control },
    { id: 'W', bearing: W, control },
  ],
});
const at = (id, approachId, extra = {}) => ({
  id, approachId, inside: false, distToStopLine: 1, speed: 0, arrivedAt: 0, waitedSec: 0, ...extra,
});
const approaching = (id, approachId, dist, speed = 10, extra = {}) => ({
  id, approachId, inside: false, distToStopLine: dist, speed, ...extra,
});
const inside = (id, approachId, extra = {}) => ({
  id, approachId, inside: true, distToStopLine: 0, speed: 10, ...extra,
});

test('createIntersection validates input', () => {
  assert.throws(() => X.createIntersection(null), TypeError);
  assert.throws(() => X.createIntersection({ id: 'x', approaches: [{ id: 'a', bearing: 0, control: 'stop' }] }), TypeError);
  assert.throws(() => X.createIntersection({ id: 'x', approaches: [
    { id: 'a', bearing: 0, control: 'stop' }, { id: 'a', bearing: 90, control: 'stop' }] }), TypeError);
  assert.throws(() => X.createIntersection({ id: 'x', approaches: [
    { id: 'a', bearing: 0, control: 'stop' }, { id: 'b', bearing: NaN, control: 'stop' }] }), TypeError);
  assert.throws(() => X.createIntersection({ id: 'x', approaches: [
    { id: 'a', bearing: 0, control: 'stop' }, { id: 'b', bearing: 90, control: 'roundabout' }] }), TypeError);
  const ix = X.createIntersection({ id: 'x', approaches: [
    { id: 'a', bearing: -90, control: 'stop' }, { id: 'b', bearing: 450, control: 'stop' }] });
  assert.equal(ix.byId.a.bearing, 270);
  assert.equal(ix.byId.b.bearing, 90);
});

test('conflict matrix: crossing conflicts, opposite straight does not, left turn does', () => {
  const ix = fourWay();
  assert.equal(X.conflicts(ix, at('a', 'N'), at('b', 'E')), true);
  assert.equal(X.conflicts(ix, at('a', 'N'), at('b', 'S')), false);
  assert.equal(X.conflicts(ix, at('a', 'N'), at('b', 'S', { turn: 'left' })), true);
  assert.equal(X.conflicts(ix, at('a', 'N'), at('b', 'N')), false);
});

test('single stopped vehicle at an all-way stop with an empty box goes', () => {
  const ix = fourWay();
  const d = X.resolve(ix, [at('a', 'N')]);
  assert.equal(d.get('a'), 'go');
});

test('moving vehicle at the line is not waiting and does not get a go', () => {
  const ix = fourWay();
  const d = X.resolve(ix, [at('a', 'N', { speed: 8 })]);
  assert.equal(d.get('a'), 'stop');
});

test('all-way stop: earlier arrival goes, later conflicting arrival stops', () => {
  const ix = fourWay();
  const d = X.resolve(ix, [at('late', 'E', { arrivedAt: 5 }), at('early', 'N', { arrivedAt: 2 })]);
  assert.equal(d.get('early'), 'go');
  assert.equal(d.get('late'), 'stop');
});

test('right-hand rule: simultaneous arrivals from N and E, the vehicle on the right (N) goes first', () => {
  const ix = fourWay();
  // A vehicle from the east, heading west, has north on its right.
  const d = X.resolve(ix, [at('fromE', 'E', { arrivedAt: 1 }), at('fromN', 'N', { arrivedAt: 1 })]);
  assert.equal(d.get('fromN'), 'go');
  assert.equal(d.get('fromE'), 'stop');
});

test('non-conflicting opposite straight vehicles both go', () => {
  const ix = fourWay();
  const d = X.resolve(ix, [at('n', 'N', { arrivedAt: 1 }), at('s', 'S', { arrivedAt: 1 })]);
  assert.equal(d.get('n'), 'go');
  assert.equal(d.get('s'), 'go');
});

test('signal approach holds on red and proceeds on green', () => {
  const ix = fourWay('signal');
  const red = X.resolve(ix, [at('a', 'N')], { signal: () => 'red' });
  assert.equal(red.get('a'), 'stop');
  const green = X.resolve(ix, [at('a', 'N')], { signal: () => 'green' });
  assert.equal(green.get('a'), 'go');
});

test('vehicle already inside blocks a conflicting entry but not a non-conflicting one', () => {
  const ix = fourWay();
  const blocked = X.resolve(ix, [inside('in', 'E'), at('a', 'N')]);
  assert.equal(blocked.get('in'), 'go');
  assert.equal(blocked.get('a'), 'stop');
  const clear = X.resolve(ix, [inside('in', 'S'), at('a', 'N')]);
  assert.equal(clear.get('a'), 'go');
});

test('two conflicting vehicles at the line in the same tick: only one is granted', () => {
  const ix = fourWay();
  const d = X.resolve(ix, [at('a', 'N', { arrivedAt: 1 }), at('b', 'W', { arrivedAt: 1 })]);
  const grants = ['a', 'b'].filter((id) => d.get(id) === 'go');
  assert.equal(grants.length, 1);
});

test('yield approach waits for an outranking through vehicle that is close, and goes when the gap is clear', () => {
  // Main road from the west (through); ramp from the north (yield). Perpendicular, so they conflict.
  const ix = X.createIntersection({ id: 'merge', approaches: [
    { id: 'main', bearing: W, control: 'through' },
    { id: 'ramp', bearing: N, control: 'yield' },
  ] });
  const close = X.resolve(ix, [at('ramp', 'ramp'), approaching('main', 'main', 20)]);
  assert.equal(close.get('ramp'), 'stop');
  const far = X.resolve(ix, [at('ramp', 'ramp'), approaching('main', 'main', 60)]);
  assert.equal(far.get('ramp'), 'go');
});

test('through vehicle is not held by a lower-priority approaching stop vehicle', () => {
  const ix = X.createIntersection({ id: 'x', approaches: [
    { id: 'main', bearing: W, control: 'through' },
    { id: 'side', bearing: N, control: 'stop' },
  ] });
  const d = X.resolve(ix, [at('through', 'main'), approaching('side', 'side', 10)]);
  assert.equal(d.get('through'), 'go');
});

test('anti-deadlock waiver removes ordering rules but never occupancy', () => {
  const ix = fourWay();
  // Waited long, but a conflicting vehicle is inside the box: must still stop.
  const blocked = X.resolve(ix, [inside('in', 'E'), at('a', 'N', { waitedSec: 100 })]);
  assert.equal(blocked.get('a'), 'stop');
  // Waited long and the earlier-arriving conflicting vehicle is merely waiting:
  // the waiver lets the long-waiting vehicle go.
  const waived = X.resolve(ix, [at('early', 'E', { arrivedAt: 1 }), at('a', 'N', { arrivedAt: 9, waitedSec: X.MAX_WAIT_SEC })]);
  assert.equal(waived.get('a'), 'go');
  assert.equal(waived.get('early'), 'stop');
});

test('reference scenario: 4-way stop with 24 vehicles never has conflicting vehicles in the box and all clear', () => {
  const ix = fourWay('stop');
  let seed = 20260101;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const approachIds = ['N', 'E', 'S', 'W'];
  const dt = 0.1;
  const crossSec = 2.0; // seconds to clear the box at 10 m/s
  const cars = [];
  for (let i = 0; i < 24; i++) {
    cars.push({
      id: 'car' + i,
      approachId: approachIds[i % 4],
      inside: false,
      distToStopLine: 40 + rand() * 120,
      speed: 10,
      arrivedAt: undefined,
      waitedSec: 0,
      crossedAt: undefined,
      enteredAt: undefined,
      done: false,
    });
  }
  let t = 0;
  const maxT = 300;
  while (t < maxT && cars.some((c) => !c.done)) {
    // Kinematics: approach at 10 m/s; stop at the line.
    for (const c of cars) {
      if (c.done || c.inside) continue;
      if (c.distToStopLine > 1) {
        c.distToStopLine = Math.max(1, c.distToStopLine - c.speed * dt);
        c.speed = c.distToStopLine <= 1 ? 0 : c.speed;
      }
      if (c.distToStopLine <= 1 && c.arrivedAt === undefined) c.arrivedAt = t;
      if (c.distToStopLine <= 1) c.speed = 0;
    }
    const waitingNow = cars.filter((c) => !c.done && !c.inside && c.distToStopLine <= 1);
    waitingNow.forEach((c) => { c.waitedSec = t - c.arrivedAt; });
    const view = cars.filter((c) => !c.done).map((c) => ({ ...c }));
    const decisions = X.resolve(ix, view);
    for (const c of cars) {
      if (c.done || c.inside) continue;
      if (decisions.get(c.id) === 'go' && c.distToStopLine <= 1) {
        c.inside = true; c.enteredAt = t; c.speed = 10;
      }
    }
    // Safety invariant: no two conflicting vehicles inside the box at the same time.
    const inBox = cars.filter((c) => c.inside);
    for (let i = 0; i < inBox.length; i++) {
      for (let j = i + 1; j < inBox.length; j++) {
        assert.equal(X.conflicts(ix, inBox[i], inBox[j]), false,
          `conflict in box at t=${t.toFixed(1)}: ${inBox[i].id} ${inBox[j].id}`);
      }
    }
    for (const c of cars) {
      if (c.inside && t - c.enteredAt >= crossSec) { c.inside = false; c.done = true; c.crossedAt = t; }
    }
    t += dt;
  }
  assert.ok(cars.every((c) => c.done), 'some vehicles never cleared the intersection');
  const finish = Math.max(...cars.map((c) => c.crossedAt));
  assert.ok(finish < 200, 'intersection took too long to clear: ' + finish.toFixed(1) + 's');
});
