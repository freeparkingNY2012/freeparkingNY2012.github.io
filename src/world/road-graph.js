/**
 * Deterministic road network graph and A* shortest-path router.
 * Requirements: SPEC §3.2 (Connected road networks), §3.3 (Vehicle routing)
 * Pure DOM-free module.
 */

export class RoadGraph {
  constructor() {
    this.nodes = new Map();
    this.edges = [];
    this.adj = new Map();
  }

  addNode(id, x, z, y = 0) {
    const node = { id, x, y, z };
    this.nodes.set(id, node);
    if (!this.adj.has(id)) this.adj.set(id, []);
    return node;
  }

  addEdge(fromId, toId, roadClass = 'arterial', bidirectional = true, speedLimitMph = 45) {
    const a = this.nodes.get(fromId);
    const b = this.nodes.get(toId);
    if (!a || !b) throw new Error(`Missing road node(s): ${fromId} -> ${toId}`);
    const lengthM = Math.hypot(b.x - a.x, b.z - a.z);
    const e1 = { from: fromId, to: toId, roadClass, lengthM, speedLimitMph };
    this.edges.push(e1);
    this.adj.get(fromId).push(e1);
    if (bidirectional) {
      const e2 = { from: toId, to: fromId, roadClass, lengthM, speedLimitMph };
      this.edges.push(e2);
      this.adj.get(toId).push(e2);
    }
    return e1;
  }

  findRoute(startId, goalId) {
    if (!this.nodes.has(startId) || !this.nodes.has(goalId)) return null;
    if (startId === goalId) return [startId];

    const goal = this.nodes.get(goalId);
    const heuristic = (id) => {
      const n = this.nodes.get(id);
      return Math.hypot(goal.x - n.x, goal.z - n.z);
    };

    const open = new Set([startId]);
    const cameFrom = new Map();
    const gScore = new Map([[startId, 0]]);
    const fScore = new Map([[startId, heuristic(startId)]]);

    while (open.size > 0) {
      let current = null;
      let bestF = Infinity;
      for (const id of open) {
        const f = fScore.get(id) ?? Infinity;
        if (f < bestF) {
          bestF = f;
          current = id;
        }
      }
      if (current === goalId) {
        const path = [current];
        while (cameFrom.has(current)) {
          current = cameFrom.get(current);
          path.push(current);
        }
        return path.reverse();
      }
      open.delete(current);
      for (const edge of this.adj.get(current) || []) {
        const tentativeG = (gScore.get(current) ?? Infinity) + edge.lengthM;
        if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
          cameFrom.set(edge.to, current);
          gScore.set(edge.to, tentativeG);
          fScore.set(edge.to, tentativeG + heuristic(edge.to));
          open.add(edge.to);
        }
      }
    }
    return null;
  }
}

export function buildGridRoadNetwork(cols = 4, rows = 4, spacingM = 120) {
  const graph = new RoadGraph();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      graph.addNode(`n_${c}_${r}`, c * spacingM, r * spacingM, 0);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = `n_${c}_${r}`;
      const cls = r === 0 || c === 0 ? 'interstate' : r % 2 === 0 ? 'arterial' : 'collector';
      if (c + 1 < cols) graph.addEdge(id, `n_${c + 1}_${r}`, cls, true, cls === 'interstate' ? 70 : 45);
      if (r + 1 < rows) graph.addEdge(id, `n_${c}_${r + 1}`, cls, true, cls === 'interstate' ? 70 : 45);
    }
  }
  return graph;
}
