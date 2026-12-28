// Drive America — interchanges, bridges, and tunnels (task 2.2.3.1).
// Places limited-access interchanges at highway junctions and flags
// bridge/tunnel segments from terrain context. Pure; DOM-free.
DA.interchanges = (function () {
  "use strict";

  const INTERCHANGE_TYPES = ["diamond", "cloverleaf", "trumpet", "parclo"];

  class InterchangeLayer {
    constructor(seed, graph, terrain, classifier) {
      this.seed = (seed >>> 0) || 1;
      this.graph = graph;
      this.terrain = terrain;
      this.classifier = classifier;
      this.interchanges = [];
      this.bridges = [];
      this.tunnels = [];
    }

    build() {
      this.interchanges = [];
      this.bridges = [];
      this.tunnels = [];
      const graph = this.graph;

      // 1) Interchanges at junctions carrying interstate/highway traffic.
      for (const node of graph.nodes) {
        const incident = graph.edgesOf(node.id);
        if (incident.length < 2) continue;
        const major = incident.filter((e) => e.class === "interstate" || e.class === "highway");
        if (major.length < 2) continue;
        const rng = DA.rng.stream(this.seed, "interchange:" + node.id);
        const type = INTERCHANGE_TYPES[rng.next() % INTERCHANGE_TYPES.length];
        const mainlines = incident.filter((e) => e.class === "interstate" || e.class === "highway");
        const ramps = [];
        // Connect each pair of distinct mainline directions with a ramp.
        for (let i = 0; i < mainlines.length; i++) {
          for (let j = i + 1; j < mainlines.length; j++) {
            const a = mainlines[i], b = mainlines[j];
            if (a === b) continue;
            ramps.push({
              fromEdge: a,
              toEdge: b,
              class: "ramp",
              lanes: 1,
              speedLimit: 40,
              elevationOffset: 8, // grade separation clearance
            });
            ramps.push({
              fromEdge: b,
              toEdge: a,
              class: "ramp",
              lanes: 1,
              speedLimit: 40,
              elevationOffset: 8,
            });
          }
        }
        this.interchanges.push({ nodeId: node.id, x: node.x, y: node.y, type, ramps });
      }

      // 2) Bridge/tunnel flags on mainline segments from terrain context.
      if (this.terrain && this.classifier) {
        for (const e of graph.edges) {
          if (e.class !== "interstate" && e.class !== "highway" && e.class !== "arterial") continue;
          const a = graph.nodes[e.from], b = graph.nodes[e.to];
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const cls = this.classifier.classify(mx, my);
          if (cls.name === "water") {
            this.bridges.push({ edge: e, x: mx, y: my, elevationOffset: 8 });
          } else if (cls.name === "rock" && cls.elevation > 170) {
            this.tunnels.push({ edge: e, x: mx, y: my, elevationOffset: 0 });
          }
        }
      }
      return this;
    }

    // Segment elevation (world terrain elevation + structure offset).
    segmentElevation(edge) {
      if (!this.terrain) return 0;
      const a = this.graph.nodes[edge.from], b = this.graph.nodes[edge.to];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      let h = this.terrain.heightAt(mx, my);
      for (const br of this.bridges) {
        if (br.edge === edge) { h += br.elevationOffset; break; }
      }
      return h;
    }
  }

  function create(seed, graph, terrain, classifier) {
    return new InterchangeLayer(seed, graph, terrain, classifier);
  }

  return { InterchangeLayer, INTERCHANGE_TYPES, create };
})();
