// DRIVE AMERICA — world/build.js
// Assemble renderable meshes from the road network + terrain. (SPEC §3.2)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.build = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Build road meshes (per road) + a ground plane mesh for the world.
  function buildWorld(network, terrain) {
    const roads = network.roads.map(function (r) {
      const mesh = DA.meshes.roadMesh(r.points, r.width, function (x, z) {
        return terrain.sampleSurface(x, z).height;
      });
      mesh.color = r.surface.color;
      return mesh;
    });
    const ground = DA.meshes.groundPlane(network.half * 2, 32);
    return { roads: roads, ground: ground };
  }

  return { buildWorld: buildWorld };
});
