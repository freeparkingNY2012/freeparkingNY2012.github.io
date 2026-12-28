// DRIVE AMERICA — tests/_setup.mjs
// Loads all source modules into the shared global DA namespace (UMD attaches to
// globalThis when run under ESM, since `module` is undefined). Order matters for
// cross-module references resolved at call time.
import '../src/core/prng.js';
import '../src/core/math.js';
import '../src/world/network.js';
import '../src/world/chunks.js';
import '../src/world/heightfield.js';
import '../src/world/terrainnoise.js';
import '../src/world/intersections.js';
import '../src/world/structures.js';
import '../src/world/props.js';
import '../src/world/determinism.js';
import '../src/world/terrain.js';
import '../src/traffic/traffic.js';
import '../src/traffic/lanes.js';
import '../src/traffic/intersections.js';
import '../src/traffic/police.js';
import '../src/traffic/pursuit.js';
import '../src/traffic/signals.js';
import '../src/render/terrainmesh.js';
import '../src/render/instance.js';
import '../src/render/vehiclemesh.js';
import '../src/render/camera.js';
import '../src/render/sun.js';
import '../src/render/postfx.js';
import '../src/game/config.js';
import '../src/game/save.js';
import '../src/game/telemetry.js';
import '../src/ui/presets.js';
import '../src/audio/core.js';
import '../src/audio/engine.js';
import '../src/audio/environment.js';
import '../src/perf/detect.js';
import '../src/perf/benchmark.js';
import '../src/perf/adaptive.js';
import '../src/perf/recommend.js';
import '../src/core/config.js';
import '../src/vehicle/specs.js';
import '../src/vehicle/profiles.js';
import '../src/vehicle/assists.js';
import '../src/vehicle/tire.js';
import '../src/vehicle/transmission.js';
import '../src/vehicle/collision.js';
import '../src/vehicle/physics.js';

export const DA = globalThis.DA;
