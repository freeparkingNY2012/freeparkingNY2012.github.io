// Drive America — roadside objects (task 2.4.2.1).
// Deterministic placement of signs, barriers, lighting, and roadside
// objects by road class. Objects are placed beyond the driving lanes.
// Pure; DOM-free.
DA.roadside = (function () {
  "use strict";

  // Spacing between roadside objects, per road class (world units).
  const SPACING = { interstate: 80, highway: 60, arterial: 40, collector: 25, local: 15, ramp: 30 };

  // Object types per road class.
  const TYPES = {
    interstate: ["guardrail", "milepost", "light", "sign"],
    highway: ["guardrail", "milepost", "light", "sign"],
    arterial: ["sign", "light", "hydrant", "guardrail"],
    collector: ["sign", "mailbox", "hydrant", "tree"],
    local: ["sign", "mailbox", "tree", "hydrant"],
    ramp: ["sign", "guardrail"],
  };

  class RoadsideLayer {
    constructor(seed, geometry) {
      this.seed = (seed >>> 0) || 1;
      this.geometry = geometry;
    }

    // Generate roadside objects for the given segments (optionally a chunk
    // filter by bounding box). Returns [{ x, y, type, rotation, roadClass,
    // signText?, speedLimit? }].
    generate(segments, bounds) {
      const objects = [];
      for (const seg of segments) {
        // Cheap reject: segments entirely outside the box.
        if (bounds && (Math.max(seg.from.x, seg.to.x) < bounds.minX ||
                       Math.min(seg.from.x, seg.to.x) > bounds.maxX ||
                       Math.max(seg.from.y, seg.to.y) < bounds.minY ||
                       Math.min(seg.from.y, seg.to.y) > bounds.maxY)) continue;
        const spacing = SPACING[seg.class] || 25;
        const types = TYPES[seg.class] || ["sign"];
        const count = Math.max(1, Math.floor(seg.length / spacing));
        const rng = DA.rng.stream(this.seed, "roadside:" + seg.edge.from + ":" + seg.edge.to);
        for (let k = 0; k < count; k++) {
          const t = (k + rng.nextFloat()) / count;
          const base = this.geometry.pointAt(seg, t);
          const side = rng.next() % 2 === 0 ? -1 : 1;
          const margin = 1.2; // clearance beyond the road edge
          const perp = [-seg.dir[1], seg.dir[0]];
          const offset = (seg.width / 2 + margin) * side;
          const x = base[0] + perp[0] * offset;
          const y = base[1] + perp[1] * offset;
          if (bounds && (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY)) continue;
          const type = types[rng.next() % types.length];
          const obj = {
            x, y, type,
            rotation: rng.nextFloat() * Math.PI * 2,
            scale: 0.9 + rng.nextFloat() * 0.4,
            roadClass: seg.class,
            segRef: seg,
          };
          if (type === "sign" && rng.chance(0.5)) {
            obj.speedLimit = seg.speedLimit;
          }
          objects.push(obj);
        }
        // Speed-limit sign at the segment start.
        const start = this.geometry.pointAt(seg, 0);
        const perp = [-seg.dir[1], seg.dir[0]];
        const off = (seg.width / 2 + 1.2) * (rng.next() % 2 === 0 ? -1 : 1);
        const sx = start[0] + perp[0] * off;
        const sy = start[1] + perp[1] * off;
        if (bounds && (sx < bounds.minX || sx > bounds.maxX || sy < bounds.minY || sy > bounds.maxY)) continue;
        objects.push({
          x: sx,
          y: sy,
          type: "speed_sign",
          rotation: 0,
          scale: 1,
          roadClass: seg.class,
          speedLimit: seg.speedLimit,
          segRef: seg,
        });
      }
      return objects;
    }

    static get SPACING() { return SPACING; }
    static get TYPES() { return TYPES; }
  }

  function create(seed, geometry) {
    return new RoadsideLayer(seed, geometry);
  }

  return { RoadsideLayer, SPACING, TYPES, create };
})();
