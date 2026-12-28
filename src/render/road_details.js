// Drive America — road markings and signs rendering (task 3.4.2.1).
// Builds lane-marking geometry from road geometry data and converts roadside
// objects into sign/barrier render data, with distance-based detail culling.
// DOM-free render data; GL-independent.
DA.renderRoadDetails = (function () {
  "use strict";

  // Distance thresholds for detail culling (world units).
  const CULL = {
    markings: 350,
    signs: 250,
    barriers: 300,
  };

  // Build lane-marking line segments for a road segment.
  // seg: road geometry record with { from, to, dir, width, lanes, markings }.
  // Returns { center: [...], edges: [...] } line point pairs.
  function buildMarkings(seg) {
    const lanes = seg.lanes || 1;
    const laneWidth = seg.width / lanes;
    const m = seg.markings || { centerLines: Math.max(0, lanes - 1), edgeLines: 2, lineType: lanes > 1 ? "dashed" : "none" };

    const toVec = (t) => [
      (seg.from.x + seg.to.x - seg.from.x) * t,
      (seg.from.y + seg.to.y - seg.from.y) * t,
    ];

    // Perpendicular offset (in XZ plane, local Y is vertical).
    const perp = [-seg.dir[1], seg.dir[0]];
    const norm = Math.hypot(perp[0], perp[1]) || 1;
    const px = perp[0] / norm, pz = perp[1] / norm;

    const lines = [];
    // Center lines between lanes: boundaries between lane i and i+1 are at
    // lane edges, offset laneWidth*i from the road centerline.
    for (let i = 1; i < lanes; i++) {
      const off = laneWidth * i - seg.width / 2;
      lines.push({
        type: m.lineType === "none" ? "solid" : "dashed",
        from: [toVec(0)[0] + px * off, toVec(0)[1] + pz * off],
        to: [toVec(1)[0] + px * off, toVec(1)[1] + pz * off],
      });
    }
    // Edge lines (solid).
    const edgeOff = seg.width / 2;
    lines.push({
      type: "solid",
      from: [toVec(0)[0] + px * edgeOff, toVec(0)[1] + pz * edgeOff],
      to: [toVec(1)[0] + px * edgeOff, toVec(1)[1] + pz * edgeOff],
    });
    lines.push({
      type: "solid",
      from: [toVec(0)[0] - px * edgeOff, toVec(0)[1] - pz * edgeOff],
      to: [toVec(1)[0] - px * edgeOff, toVec(1)[1] - pz * edgeOff],
    });
    return lines;
  }

  // Convert a roadside object into sign or barrier render data.
  // obj: { x, y, type, rotation, scale, roadClass, speedLimit }.
  function buildSign(obj) {
    if (obj.type === "speed_sign") {
      return {
        kind: "sign",
        subKind: "speed",
        position: [obj.x, 0, obj.y],
        rotation: obj.rotation,
        scale: obj.scale,
        text: String(obj.speedLimit || ""),
        roadClass: obj.roadClass,
      };
    }
    if (obj.type === "barrier" || obj.type === "guardrail") {
      return {
        kind: "barrier",
        position: [obj.x, 0, obj.y],
        rotation: obj.rotation,
        scale: obj.scale,
        roadClass: obj.roadClass,
      };
    }
    return {
      kind: "sign",
      subKind: "generic",
      position: [obj.x, 0, obj.y],
      rotation: obj.rotation,
      scale: obj.scale,
      roadClass: obj.roadClass,
    };
  }

  // Assemble the detail render set for a chunk, culled by camera distance.
  // roads: road geometry records for the chunk (with markings).
  // roadside: roadside objects for the chunk.
  // cameraPos: [x, y, z] camera position.
  function buildDetails(roads, roadside, cameraPos) {
    const markings = [];
    for (const seg of roads || []) {
      for (const line of buildMarkings(seg)) {
        const mid = [
          (line.from[0] + line.to[0]) / 2,
          (line.from[1] + line.to[1]) / 2,
        ];
        const dist = Math.hypot(mid[0] - cameraPos[0], mid[1] - cameraPos[2]);
        if (dist > CULL.markings) continue;
        markings.push({
          type: line.type,
          from: line.from,
          to: line.to,
          segClass: seg.class,
          distance: dist,
        });
      }
    }

    const signs = [];
    for (const obj of roadside || []) {
      const dist = Math.hypot(obj.x - cameraPos[0], obj.y - cameraPos[2]);
      const renderObj = buildSign(obj);
      if (renderObj.kind === "sign" && dist > CULL.signs) continue;
      if (renderObj.kind === "barrier" && dist > CULL.barriers) continue;
      signs.push(Object.assign({ distance: dist }, renderObj));
    }
    return { markings, signs };
  }

  // Dash pattern for dashed markings: fraction of line drawn, then gap.
  function dashPattern(type) {
    if (type === "dashed") return { on: 0.6, off: 0.4 };
    return { on: 1.0, off: 0.0 };
  }

  return { buildMarkings, buildSign, buildDetails, dashPattern, CULL };
})();
