/**
 * Intersection control and right-of-way (task 5.1.3.1).
 * Requirements: WRL-0039 (intersections and right-of-way), WRL-0040 (signs/lights control assignment).
 *
 * DOM-free and deterministic. The module decides; the caller applies braking
 * and kinematics. Approaches are described by their compass bearing, the
 * direction the vehicle comes FROM (0 = north, 90 = east), in degrees.
 *
 * Control classes (per approach):
 *   'uncontrolled' / 'through'  - major road, has priority over yield/stop.
 *   'signal'                    - follows the caller-supplied signal state.
 *   'stop'                      - all-way or two-way stop; must stop, then wait.
 *   'yield'                     - minor road; yields to conflicting through traffic.
 *
 * Right-of-way rules, in order:
 *   1. Vehicles already inside the box always continue.
 *   2. Signal approaches hold on red.
 *   3. Stop approaches must have come to a stop at the line first.
 *   4. A vehicle yields to any conflicting vehicle inside the box, or any
 *      conflicting approaching vehicle that would reach the box before it
 *      could clear (ETA gap).
 *   5. Among conflicting waiting vehicles, lower class wins; then earlier
 *      arrival; then the right-hand rule (yield to the vehicle on your right);
 *      then id.
 *   6. Anti-deadlock: after MAX_WAIT_SEC waiting, rule 5 is waived. Rules 1-4
 *      (occupancy and gaps) are never waived, so waiving cannot cause overlap.
 *
 * Conflict model: different approaches conflict, except opposite approaches
 * whose vehicles both go straight (bearings 180 degrees apart). Left turns
 * conflict with their opposite approach. Same-approach vehicles never conflict
 * here; queuing is car-following's job.
 */
'use strict';

  const CONTROLS = ['uncontrolled', 'through', 'signal', 'stop', 'yield'];
  var RANK = { uncontrolled: 0, through: 0, signal: 0, stop: 1, yield: 2 };

  // Time the box needs to clear: crossing length / typical speed (documented
  // model constant; see tests for the reference scenario).
  const ZONE_CLEAR_SEC = 3.0;
  const MAX_WAIT_SEC = 12.0;
  var STOPPED_SPEED = 0.5; // m/s
  var AT_LINE_DIST = 1.0;  // m

  function normBearing(b) {
    var r = b % 360;
    return r < 0 ? r + 360 : r;
  }

  function bearingDiff(a, b) {
    var d = Math.abs(normBearing(a) - normBearing(b)) % 360;
    return d > 180 ? 360 - d : d;
  }

  // Bearing of the approach on the vehicle's right, as seen by a vehicle
  // arriving from `bearing` (a vehicle from the south, bearing 180, has east, 90, on its right).
  function rightBearing(bearing) {
    return normBearing(bearing - 90);
  }

  function createIntersection(spec) {
    if (!spec || typeof spec.id !== 'string') throw new TypeError('intersection id required');
    if (!Array.isArray(spec.approaches) || spec.approaches.length < 2) {
      throw new TypeError('at least two approaches required');
    }
    var seen = {};
    var approaches = spec.approaches.map(function (a) {
      if (typeof a.id !== 'string' || seen[a.id]) throw new TypeError('approach ids must be unique strings');
      seen[a.id] = true;
      if (!isFinite(a.bearing)) throw new TypeError('approach bearing must be finite');
      if (CONTROLS.indexOf(a.control) < 0) throw new TypeError('unknown control: ' + a.control);
      return { id: a.id, bearing: normBearing(a.bearing), control: a.control };
    });
    var byId = {};
    approaches.forEach(function (a) { byId[a.id] = a; });
    return { id: spec.id, approaches: approaches, byId: byId };
  }

  function conflicts(ix, a, b) {
    if (a.approachId === b.approachId) return false;
    var pa = ix.byId[a.approachId], pb = ix.byId[b.approachId];
    if (!pa || !pb) throw new RangeError('agent on unknown approach');
    var opposite = bearingDiff(pa.bearing, pb.bearing) === 180;
    if (opposite) return a.turn === 'left' || b.turn === 'left';
    return true;
  }

  function isWaiting(a) {
    return !a.inside && a.distToStopLine <= AT_LINE_DIST && a.speed <= STOPPED_SPEED;
  }

  function eta(a) {
    if (a.inside) return 0;
    return a.distToStopLine / Math.max(a.speed, 0.1);
  }

  // Priority ordering of two waiting agents: returns negative if a has priority.
  function outranks(ix, a, b, waivedA) {
    var ra = RANK[ix.byId[a.approachId].control];
    var rb = RANK[ix.byId[b.approachId].control];
    if (ra !== rb) return ra - rb;
    if (!waivedA) {
      var ta = a.arrivedAt == null ? Infinity : a.arrivedAt;
      var tb = b.arrivedAt == null ? Infinity : b.arrivedAt;
      if (ta !== tb) return ta < tb ? -1 : 1;
      // Right-hand rule: the agent on the other's right goes first.
      var pa = ix.byId[a.approachId], pb = ix.byId[b.approachId];
      if (bearingDiff(pb.bearing, rightBearing(pa.bearing)) === 0) return 1;
      if (bearingDiff(pa.bearing, rightBearing(pb.bearing)) === 0) return -1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  /**
   * Resolve one tick. Returns Map<agentId, 'go' | 'stop'>.
   * agents: [{ id, approachId, turn?, inside, distToStopLine, speed,
   *            arrivedAt?, waitedSec? }]
   * signal: function(approachId) -> 'green' | 'amber' | 'red' (optional).
   */
  function resolve(ix, agents, options) {
    var opts = options || {};
    var signal = typeof opts.signal === 'function' ? opts.signal : function () { return 'green'; };
    var decisions = new Map();
    var occupied = []; // vehicles inside the box or granted this tick

    agents.forEach(function (a) {
      if (a.inside) { decisions.set(a.id, 'go'); occupied.push(a); }
    });

    // Approaching vehicles that will reach the box soon also block entry.
    var approaching = agents.filter(function (a) { return !a.inside && !isWaiting(a); });
    // Anti-deadlock vehicles are processed first (their ordering rule is
    // waived); occupancy and gap checks below still apply to them.
    var waiting = agents.filter(isWaiting).sort(function (a, b) {
      var wa = (a.waitedSec || 0) >= MAX_WAIT_SEC ? 0 : 1;
      var wb = (b.waitedSec || 0) >= MAX_WAIT_SEC ? 0 : 1;
      if (wa !== wb) return wa - wb;
      return outranks(ix, a, b, false);
    });

    waiting.forEach(function (w) {
      var control = ix.byId[w.approachId].control;
      var waived = (w.waitedSec || 0) >= MAX_WAIT_SEC;
      var decision = 'go';

      if (control === 'signal' && signal(w.approachId) === 'red') decision = 'stop';

      if (decision === 'go') {
        // Occupancy and gaps are never waived.
        for (var i = 0; i < occupied.length && decision === 'go'; i++) {
          if (conflicts(ix, w, occupied[i])) decision = 'stop';
        }
      }
      if (decision === 'go') {
        // Only approaching vehicles that outrank w can force it to hold; a
        // lower-priority approaching vehicle must yield to w instead.
        for (var k = 0; k < approaching.length && decision === 'go'; k++) {
          var ap = approaching[k];
          if (conflicts(ix, w, ap) && eta(ap) < ZONE_CLEAR_SEC && outranks(ix, ap, w, false) < 0) {
            decision = 'stop';
          }
        }
      }
      if (decision === 'go' && control !== 'signal' && control !== 'uncontrolled' && control !== 'through') {
        // Stop and yield approaches yield to conflicting waiting vehicles that
        // outrank them, unless the anti-deadlock waiver applies.
        if (!waived) {
          for (var j = 0; j < waiting.length && decision === 'go'; j++) {
            var o = waiting[j];
            if (o === w || decisions.get(o.id) === 'go') continue;
            if (conflicts(ix, w, o) && outranks(ix, o, w, false) < 0) decision = 'stop';
          }
        }
      }

      if (decision === 'go') { decisions.set(w.id, 'go'); occupied.push(w); }
      else decisions.set(w.id, 'stop');
    });

    agents.forEach(function (a) { if (!decisions.has(a.id)) decisions.set(a.id, 'stop'); });
    return decisions;
  }

export const CONTROLS_LIST = CONTROLS;
export { ZONE_CLEAR_SEC, MAX_WAIT_SEC, createIntersection, conflicts, resolve };
export const _internal = { normBearing, bearingDiff, rightBearing };
