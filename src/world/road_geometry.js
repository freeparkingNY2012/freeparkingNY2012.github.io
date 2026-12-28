// Drive America — road geometry: centerline, width, crown, banking,
// markings (task 2.2.4.1). Derives driving geometry from the road graph and
// terrain so rendering, physics, and navigation share one source of truth.
// Pure; DOM-free.
DA.roadGeometry = (function () {
  "use strict";

  const WIDTHS = { interstate: 12, highway: 10, arterial: 8, collector: 6, local: 5, ramp: 5 };
  const CROWN_HEIGHT = 0.15; // meters
  const CROSS_SLOPE = 0.02; // transverse slope

  class RoadGeometry {
    constructor(seed, graph, terrain) {
      this.seed = (seed >>> 0) || 1;
      this.graph = graph;
      this.terrain = terrain;
      this.segments = [];
      this._byEdge = new Map();
    }

    build() {
      this.segments = [];
      this._byEdge.clear();
      const graph = this.graph;
      for (const e of graph.edges) {
        const a = graph.nodes[e.from], b = graph.nodes[e.to];
        const dx = b.x - a.x, dy = b.y - a.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const dir = length > 1e-9 ? [dx / length, dy / length] : [1, 0];
        const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
        const elevation = this.terrain ? this.terrain.heightAt(midX, midY) : 0;

        // Banking from terrain grade along the road direction.
        let banking = 0;
        if (this.terrain) {
          const g = DA.math.util.clamp(this.terrain.gradeAt(midX, midY), 0, 0.6);
          banking = g * 0.8;
        }

        const width = WIDTHS[e.class] || 6;
        const lanes = Math.max(1, e.lanes);
        const seg = {
          edge: e,
          from: { x: a.x, y: a.y, id: a.id },
          to: { x: b.x, y: b.y, id: b.id },
          dir,
          length,
          class: e.class,
          width,
          lanes,
          speedLimit: e.speedLimit,
          elevation,
          banking,
          crown: { height: CROWN_HEIGHT, crossSlope: CROSS_SLOPE },
          // Lane markings: one dashed line between lanes, solid edges.
          markings: {
            centerLines: lanes - 1,
            edgeLines: 2,
            lineType: lanes > 1 ? "dashed" : "none",
          },
        };
        this.segments.push(seg);
        this._byEdge.set(e, seg);
      }
      return this;
    }

    // World position at parameter t in [0, 1] along a segment.
    pointAt(seg, t) {
      const tt = DA.math.util.clamp(t, 0, 1);
      return [
        seg.from.x + seg.dir[0] * seg.length * tt,
        seg.from.y + seg.dir[1] * seg.length * tt,
      ];
    }

    // World position of a lane center: laneIndex from the left edge (0-based).
    laneCenter(seg, laneIndex) {
      const laneWidth = seg.width / seg.lanes;
      const offset = (laneIndex + 0.5) * laneWidth - seg.width / 2;
      // Perpendicular to direction.
      const px = -seg.dir[1], py = seg.dir[0];
      return [seg.from.x + seg.dir[0] * 0 + px * offset, seg.from.y + seg.dir[1] * 0 + py * offset];
    }

    // Lateral offset from the centerline at a segment (for crown/banking math).
    lateralSign(seg, side) {
      return side === "left" ? -1 : 1;
    }

    ofEdge(edge) {
      return this._byEdge.get(edge);
    }

    static get WIDTHS() { return WIDTHS; }
  }

  function create(seed, graph, terrain) {
    return new RoadGeometry(seed, graph, terrain);
  }

  return { RoadGeometry, WIDTHS, create };
})();
