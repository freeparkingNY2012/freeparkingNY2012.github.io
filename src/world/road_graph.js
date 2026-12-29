// Drive America — road hierarchy and deterministic graph (task 2.2.1.1).
// Generates a connected, hierarchical road network from a seed:
//   interstate -> highway -> arterial -> collector -> local
// Grid levels share coordinates (with position-pure jitter), so nodes merge
// across levels and the full graph is connected. Pure; DOM-free.
DA.roadGraph = (function () {
  "use strict";

  // level -> road class parameters. Spacing is in world units.
  const LEVELS = [
    // Spacings follow a real hierarchical network: freeways are rare corridors,
    // local streets fill the block grid. Earlier values (25-400) stacked five
    // full-region grids on top of each other and turned the whole map into one
    // continuous paved surface, which erased the terrain and the districts.
    { class: "interstate", spacing: 2600, lanes: 2, speedLimit: 75 },
    { class: "highway", spacing: 1150, lanes: 2, speedLimit: 70 },
    { class: "arterial", spacing: 560, lanes: 2, speedLimit: 55 },
    { class: "collector", spacing: 300, lanes: 1, speedLimit: 45 },
    { class: "local", spacing: 150, lanes: 1, speedLimit: 35 },
  ];

  class RoadGraph {
    constructor(seed, regionSize) {
      this.seed = (seed >>> 0) || 1;
      this.regionSize = regionSize || 1200;
      this._jitterNoise = DA.terrainNoise.create(DA.rng.hashSeed("roadjitter:" + this.seed));
      this.nodes = [];
      this.edges = [];
      this._nodeIndex = new Map();
    }

    // Position-pure jitter: same coordinate always gets the same offset,
    // so grid nodes at different levels merge correctly.
    _jitter(x, y) {
      const n = this._jitterNoise;
      const jx = (n.noise2(x * 0.01, y * 0.01) - 0.5) * 24;
      const jy = (n.noise2(x * 0.01 + 100, y * 0.01 + 100) - 0.5) * 24;
      return [jx, jy];
    }

    _nodeKey(x, y) {
      return Math.round(x * 10) + "," + Math.round(y * 10);
    }

    _getOrCreateNode(x, y, cls) {
      const key = this._nodeKey(x, y);
      let node = this._nodeIndex.get(key);
      if (!node) {
        node = { id: this.nodes.length, x, y, classes: [] };
        this.nodes.push(node);
        this._nodeIndex.set(key, node);
      }
      if (node.classes.indexOf(cls) < 0) node.classes.push(cls);
      return node;
    }

    _addEdge(a, b, level) {
      const cls = LEVELS[level];
      const dx = b.x - a.x, dy = b.y - a.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length < 1e-6) return;
      this.edges.push({
        from: a.id, to: b.id, class: cls.class,
        lanes: cls.lanes, speedLimit: cls.speedLimit, length,
        level,
      });
    }

    generate() {
      const half = this.regionSize / 2;
      for (let level = 0; level < LEVELS.length; level++) {
        const spacing = LEVELS[level].spacing;
        const iMin = Math.floor(-half / spacing), iMax = Math.ceil(half / spacing);
        for (let i = iMin; i <= iMax; i++) {
          for (let j = iMin; j <= iMax; j++) {
            const baseX = i * spacing, baseY = j * spacing;
            const jit = this._jitter(baseX, baseY);
            const x = baseX + jit[0], y = baseY + jit[1];
            if (Math.abs(x) > half + spacing || Math.abs(y) > half + spacing) continue;
            const node = this._getOrCreateNode(x, y, LEVELS[level].class);
            // Connect east and north neighbors at this level.
            if (i > iMin) {
              const nbBaseX = (i - 1) * spacing, nbBaseY = j * spacing;
              const nj = this._jitter(nbBaseX, nbBaseY);
              const nb = this._getOrCreateNode(nbBaseX + nj[0], nbBaseY + nj[1], LEVELS[level].class);
              this._addEdge(node, nb, level);
            }
            if (j > iMin) {
              const nbBaseX = i * spacing, nbBaseY = (j - 1) * spacing;
              const nj = this._jitter(nbBaseX, nbBaseY);
              const nb = this._getOrCreateNode(nbBaseX + nj[0], nbBaseY + nj[1], LEVELS[level].class);
              this._addEdge(node, nb, level);
            }
          }
        }
      }
      return this;
    }

    // BFS connectivity: returns the set of node ids reachable from `startId`.
    reachableFrom(startId) {
      const adj = new Map();
      for (const e of this.edges) {
        if (!adj.has(e.from)) adj.set(e.from, []);
        if (!adj.has(e.to)) adj.set(e.to, []);
        adj.get(e.from).push(e.to);
        adj.get(e.to).push(e.from);
      }
      const seen = new Set();
      const queue = [startId];
      seen.add(startId);
      while (queue.length > 0) {
        const cur = queue.shift();
        const nbrs = adj.get(cur) || [];
        for (const n of nbrs) {
          if (!seen.has(n)) { seen.add(n); queue.push(n); }
        }
      }
      return seen;
    }

    isConnected() {
      if (this.nodes.length === 0) return false;
      return this.reachableFrom(this.nodes[0].id).size === this.nodes.length;
    }

    // Edges incident to a node.
    edgesOf(nodeId) {
      return this.edges.filter((e) => e.from === nodeId || e.to === nodeId);
    }

    // Nearest node to a world position.
    nearestNode(x, y) {
      let best = null, bestD = Infinity;
      for (const n of this.nodes) {
        const dx = n.x - x, dy = n.y - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = n; }
      }
      return best;
    }

    static get LEVELS() { return LEVELS; }
  }

  function create(seed, regionSize) {
    return new RoadGraph(seed, regionSize);
  }

  return { RoadGraph, LEVELS, create };
})();
