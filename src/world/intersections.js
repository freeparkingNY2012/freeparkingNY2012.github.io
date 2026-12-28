// Drive America — intersection generation (task 2.2.2.1).
// Derives intersection data from the road graph: approaches per junction,
// traffic-control assignment, and right-of-way rules. Pure; DOM-free.
DA.intersections = (function () {
  "use strict";

  const CLASS_RANK = {
    interstate: 5, highway: 4, arterial: 3, collector: 2, local: 1,
  };

  function controlForClass(cls) {
    if (cls === "interstate" || cls === "highway") return "none";
    if (cls === "arterial") return "traffic_light";
    if (cls === "collector") return "stop";
    return "yield";
  }

  class IntersectionLayer {
    constructor(seed, graph) {
      this.seed = (seed >>> 0) || 1;
      this.graph = graph;
      this.intersections = [];
      this._byNode = new Map();
    }

    build() {
      this.intersections = [];
      this._byNode.clear();
      const graph = this.graph;
      for (const node of graph.nodes) {
        const incident = graph.edgesOf(node.id);
        if (incident.length < 2) continue; // not a junction
        const rng = DA.rng.stream(this.seed, "intersection:" + node.id);
        const approaches = [];
        for (const e of incident) {
          const otherId = e.from === node.id ? e.to : e.from;
          const other = graph.nodes[otherId];
          const cls = e.class;
          // Deterministic light/stop variation on arterials.
          let control = controlForClass(cls);
          if (cls === "arterial" && rng.chance(0.25)) control = "stop";
          approaches.push({
            edgeId: e,
            fromNode: node.id,
            toNode: otherId,
            roadClass: cls,
            lanes: e.lanes,
            control,
            rank: CLASS_RANK[cls],
          });
        }
        const ix = {
          nodeId: node.id,
          x: node.x,
          y: node.y,
          approaches,
        };
        this.intersections.push(ix);
        this._byNode.set(node.id, ix);
      }
      return this;
    }

    of(nodeId) {
      return this._byNode.get(nodeId);
    }

    // Right-of-way between two approaches at one intersection.
    // Returns "a", "b", or "alternating".
    rightOfWay(a, b) {
      if (a.control === "none") return "a";
      if (b.control === "none") return "b";
      if (a.control === "traffic_light" && b.control === "traffic_light") return "alternating";
      if (a.control === "traffic_light") return "a";
      if (b.control === "traffic_light") return "b";
      if (a.control === "stop" && b.control === "stop") {
        return a.rank > b.rank ? "a" : b.rank > a.rank ? "b" : "alternating";
      }
      if (a.control === "stop") return "a";
      if (b.control === "stop") return "b";
      // yield vs yield: higher class wins
      if (a.rank > b.rank) return "a";
      if (b.rank > a.rank) return "b";
      return "alternating";
    }
  }

  function create(seed, graph) {
    return new IntersectionLayer(seed, graph);
  }

  return { IntersectionLayer, CLASS_RANK, controlForClass, create };
})();
