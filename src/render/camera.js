// DRIVE AMERICA — render/camera.js
// Chase + free cameras producing a view-projection matrix (DEC-003, SPEC §5.8).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.camera = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function mat4Perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, (2 * far * near) / (near - far), 0,
    ]);
  }

  // lookAt view matrix (right-handed, -Z forward). Returns Float32Array (column-major).
  function lookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
  }

  // Chase camera: follows a vehicle, offset behind & above, smoothed.
  function createChaseCamera() {
    const cam = {
      eye: [0, 6, 10], target: [0, 1, 0],
      dist: 9, height: 5, lookAhead: 6,
      smooth: 0.1,
      _inited: false,
    };
    cam.update = function (veh) {
      const st = veh.state;
      // Speed-aware framing: look further ahead and pull in slightly as
      // speed rises so the road reads clearly at high speed without the
      // camera lagging too far behind.
      const sp = st.speed || 0;
      const la = cam.lookAhead + sp * 0.3;
      const dist = cam.dist - Math.min(sp * 0.012, 1.8);
      const back = -Math.sin(st.yaw), fwd = -Math.cos(st.yaw);
      const desiredEye = [
        st.x + back * dist,
        st.y + cam.height,
        st.z + fwd * dist,
      ];
      const desiredTarget = [
        st.x + Math.sin(st.yaw) * la,
        st.y + 1.2,
        st.z + Math.cos(st.yaw) * la,
      ];
      // Snap to the vehicle on the first update so the world is on-screen
      // immediately (the camera otherwise starts at the origin and slowly
      // converges, leaving the view grey/off-screen while the vehicle is far
      // from the origin).
      if (!cam._inited) {
        for (let i = 0; i < 3; i++) { cam.eye[i] = desiredEye[i]; cam.target[i] = desiredTarget[i]; }
        cam._inited = true;
      } else {
        for (let i = 0; i < 3; i++) {
          cam.eye[i] += (desiredEye[i] - cam.eye[i]) * cam.smooth;
          cam.target[i] += (desiredTarget[i] - cam.target[i]) * cam.smooth;
        }
      }
      return { eye: cam.eye, target: cam.target };
    };
    return cam;
  }

  return { mat4Perspective: mat4Perspective, lookAt: lookAt, createChaseCamera: createChaseCamera };
});
