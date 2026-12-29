// Drive America — road surface data and collision metadata (task 2.2.5.1).
// Derives surface friction and collision primitives from the same geometry
// pass so rendering, physics, and navigation cannot diverge. Pure; DOM-free.
DA.roadSurface = (function () {
  "use strict";

  // Pavement friction multipliers per road class on top of terrain friction.
  const CLASS_FRICTION = {
    interstate: 1.0, highway: 1.0, arterial: 0.98, collector: 0.95, local: 0.92, ramp: 0.95,
  };

  class RoadSurface {
    constructor(seed, geometry, classifier) {
      this.seed = (seed >>> 0) || 1;
      this.geometry = geometry;
      this.classifier = classifier;
      this.segments = [];
      this._byEdge = new Map();
    }

    build() {
      this.segments = [];
      this._byEdge.clear();
      for (const seg of this.geometry.segments) {
        const mid = this.geometry.pointAt(seg, 0.5);
        const terrain = this.classifier ? this.classifier.classify(mid[0], mid[1]) : null;
        const base = terrain ? terrain.friction : 0.8;
        const multiplier = CLASS_FRICTION[seg.class] || 0.95;
        const friction = Math.min(1.2, base * multiplier);
        const surface = {
          friction,
          roughness: terrain ? terrain.roughness : 0.5,
          material: terrain ? terrain.name : "unknown",
          wet: false, // set by weather at runtime
        };
        const record = { segment: seg, surface, mid };
        this.segments.push(record);
        this._byEdge.set(seg.edge, record);
      }
      return this;
    }

    // Collision quad corners for a segment: left/right edges at both ends.
    collisionPolygon(seg) {
      const perp = [-seg.dir[1], seg.dir[0]];
      const hw = seg.width / 2;
      const fl = [seg.from.x + perp[0] * hw, seg.from.y + perp[1] * hw];
      const fr = [seg.from.x - perp[0] * hw, seg.from.y - perp[1] * hw];
      const tl = [seg.to.x + perp[0] * hw, seg.to.y + perp[1] * hw];
      const tr = [seg.to.x - perp[0] * hw, seg.to.y - perp[1] * hw];
      return [fl, fr, tr, tl];
    }

    // A point on the collision surface at parameter t and lateral offset
    // in [-1, 1] (0 = centerline, ±1 = road edges).
    surfacePoint(seg, t, lateral) {
      const tt = DA.math.util.clamp(t, 0, 1);
      const la = DA.math.util.clamp(lateral, -1, 1);
      const base = this.geometry.pointAt(seg, tt);
      const perp = [-seg.dir[1], seg.dir[0]];
      return [base[0] + perp[0] * (la * seg.width / 2), base[1] + perp[1] * (la * seg.width / 2)];
    }

    // Distance from a world point to the segment's centerline, and whether
    // it lies within the road width (a fast collision rejection test).
    // A small tolerance absorbs floating-point equality at the exact edges.
    pointToSegment(seg, x, y) {
      const ax = seg.from.x, ay = seg.from.y;
      const bx = seg.to.x, by = seg.to.y;
      const dx = bx - ax, dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      let t = lenSq > 0 ? ((x - ax) * dx + (y - ay) * dy) / lenSq : 0;
      t = DA.math.util.clamp(t, 0, 1);
      const cx = ax + dx * t, cy = ay + dy * t;
      const lateral = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      return { t, lateral, onRoad: lateral <= seg.width / 2 + 1e-6 };
    }

    ofEdge(edge) {
      return this._byEdge.get(edge);
    }

    static get CLASS_FRICTION() { return CLASS_FRICTION; }
  }

  function create(seed, geometry, classifier) {
    return new RoadSurface(seed, geometry, classifier);
  }

  return { RoadSurface, CLASS_FRICTION, create };
})();
