// Drive America — camera and lens (task 3.1.3.1).
// Chase camera with look-ahead, free camera, and lens distortion parameters.
// Pure math; DOM-free.
DA.renderCamera = (function () {
  "use strict";

  const M = () => DA.math;

  class Camera {
    constructor() {
      this.position = [0, 5, 10];
      this.target = [0, 0, 0];
      this.up = [0, 1, 0];
      this.fov = 60 * Math.PI / 180;
      this.aspect = 16 / 9;
      this.near = 0.1;
      this.far = 2000;
      this.lens = { barrel: 0.0, pincushion: 0.0, chromatic: 0.0 };
      // Chase parameters.
      this.chase = { distance: 7, height: 3.2, lookAhead: 4.5, smoothing: 6 };
      this._tmp = [0, 0, 0];
    }

    setAspect(aspect) {
      this.aspect = aspect > 0 ? aspect : 16 / 9;
    }

    // Advance the chase camera toward a vehicle state.
    // vehicle: { position: [x,y,z], heading: yaw radians }
    updateChase(vehicle, dt) {
      const m = M();
      const c = this.chase;
      const yaw = vehicle.heading || 0;
      // Forward direction from yaw (assuming -z forward convention).
      const forward = [-Math.sin(yaw), 0, -Math.cos(yaw)];
      const desired = [
        vehicle.position[0] - forward[0] * c.distance,
        vehicle.position[1] + c.height,
        vehicle.position[2] - forward[2] * c.distance,
      ];
      // Smooth the position; clamp height to avoid flipping.
      const t = 1 - Math.exp(-c.smoothing * (dt || 1 / 60));
      this.position[0] += (desired[0] - this.position[0]) * t;
      this.position[2] += (desired[2] - this.position[2]) * t;
      const desiredY = Math.max(0.6, desired[1]);
      this.position[1] += (desiredY - this.position[1]) * t;
      // Look target with look-ahead along the heading.
      this.target[0] = vehicle.position[0] + forward[0] * c.lookAhead;
      this.target[1] = vehicle.position[1] + 1.0;
      this.target[2] = vehicle.position[2] + forward[2] * c.lookAhead;
    }

    // Set a free-camera state directly.
    setFree(position, target) {
      this.position = position.slice();
      this.target = target.slice();
    }

    viewMatrix() {
      return DA.math.M4.lookAt(this.position, this.target, this.up);
    }

    projectionMatrix() {
      return DA.math.M4.perspective(this.fov, this.aspect, this.near, this.far);
    }

    // View-projection combined.
    viewProjection() {
      return DA.math.M4.multiply(this.projectionMatrix(), this.viewMatrix());
    }

    // Screen-space lens distortion parameters (applied in post-processing).
    distortion() {
      return { barrel: this.lens.barrel, pincushion: this.lens.pincushion, chromatic: this.lens.chromatic };
    }
  }

  function create() {
    return new Camera();
  }

  return { Camera, create };
})();
