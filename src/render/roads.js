// Drive America — instanced road segment rendering (task 3.4.1.1).
// Converts road geometry segments into instanced quad render data (one
// instance per segment) with per-instance surface tint. GL draw calls use
// a single instancing call per batch. GL is injected; geometry logic is
// DOM-free and testable.
DA.renderRoads = (function () {
  "use strict";

  // Build instanced render data for a set of road segments.
  // segments: array of geometry records with { from, to, dir, length, class,
  // width, lanes, surface: { friction, material } }.
  // Returns { instances, batch } where each instance holds the quad's
  // transform (position, orientation, size) and surface tint.
  function buildRoadInstances(segments) {
    const instances = [];
    for (const seg of segments) {
      const midX = (seg.from.x + seg.to.x) / 2;
      const midZ = (seg.from.y + seg.to.y) / 2;
      // Orientation: direction angle in the XZ plane.
      const dx = seg.to.x - seg.from.x;
      const dz = seg.to.y - seg.from.y;
      const angle = Math.atan2(dx, dz);
      // Surface tint derived from friction: wet/low-friction roads darken.
      const friction = seg.surface ? seg.surface.friction : 0.8;
      const tint = 0.55 + 0.45 * Math.min(1, friction);
      instances.push({
        position: [midX, seg.elevation || 0, midZ],
        angle,
        length: seg.length,
        width: seg.width,
        tint,
        class: seg.class,
        speedLimit: seg.speedLimit,
      });
    }
    return {
      instances,
      batch: {
        // Base quad geometry (unit quad on the XZ plane, centered at origin).
        quad: new Float32Array([
          -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5,
        ]),
        // Instance attributes packed per instance:
        // [posX, posY, posZ, angle, length, width, tint, classCode]
        stride: 8,
      },
    };
  }

  // Pack an instance into a Float32Array row for GPU instancing.
  function packInstance(inst, classCodes) {
    const code = classCodes[inst.class] !== undefined ? classCodes[inst.class] : 0;
    return [
      inst.position[0], inst.position[1], inst.position[2],
      inst.angle, inst.length, inst.width, inst.tint, code,
    ];
  }

  // Flatten all instances into a single Float32Array for a single draw call.
  function buildInstanceBuffer(instances, classCodes) {
    const out = new Float32Array(instances.length * 8);
    for (let i = 0; i < instances.length; i++) {
      const row = packInstance(instances[i], classCodes || {});
      out.set(row, i * 8);
    }
    return out;
  }

  const CLASS_CODES = {
    interstate: 0,
    highway: 1,
    arterial: 2,
    collector: 3,
    local: 4,
  };

  // Draw road instances with a single instanced draw call. GL is injected.
  function draw(gl, shader, instances, classCodes) {
    if (!instances.length) return 0;
    const data = buildInstanceBuffer(instances, classCodes);
    // The GPU-side attribute setup happens in the renderer; here we only
    // report the instanced draw plan so it stays testable headlessly.
    void gl;
    void shader;
    return {
      drawMode: "instanced",
      instanceCount: instances.length,
      buffer: data,
    };
  }

  return { buildRoadInstances, packInstance, buildInstanceBuffer, draw, CLASS_CODES };
})();
