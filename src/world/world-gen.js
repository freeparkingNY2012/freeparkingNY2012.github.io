import { fbm2D, mulberry32 } from '../core/prng.js';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { ROAD_TYPES } from './road-types.js';

/**
 * Deterministic procedural American open-world generator.
 * Both rendering and vehicle physics query this exact single source of truth.
 */
export class WorldGenerator {
  constructor(seed = 1776) {
    this.seed = seed | 0;
    const rng = mulberry32(this.seed);
    this.phaseA = rng() * Math.PI * 2;
    this.phaseB = rng() * Math.PI * 2;
    this.phaseC = rng() * Math.PI * 2;
    this.roadType = ROAD_TYPES.interstate;
  }

  getRoadCenterX(z) {
    return (
      Math.sin(z * 0.0022 + this.phaseA) * 85 +
      Math.sin(z * 0.0058 + this.phaseB) * 28 +
      Math.cos(z * 0.0011 + this.phaseC) * 45
    );
  }

  getRoadTangentX(z) {
    const dz = 1.0;
    return (this.getRoadCenterX(z + dz) - this.getRoadCenterX(z - dz)) / (2 * dz);
  }

  getRoadElevation(z) {
    const base =
      Math.sin(z * 0.0017 + this.phaseB) * 14 +
      Math.sin(z * 0.0041 + this.phaseC) * 4.5 +
      Math.cos(z * 0.0008 + this.phaseA) * 8;
    return base;
  }

  getRoadGrade(z) {
    const dz = 1.0;
    return (this.getRoadElevation(z + dz) - this.getRoadElevation(z - dz)) / (2 * dz);
  }

  getBiomeAt(z) {
    const v = Math.sin(z * 0.00045 + this.phaseA);
    if (v > 0.35) return 'desert';
    if (v < -0.35) return 'mountain';
    return 'heartland';
  }

  getSurfaceAt(x, z) {
    const cx = this.getRoadCenterX(z);
    const dx = Math.abs(x - cx);
    const halfRoad = this.roadType.width * 0.5;
    const halfShoulder = halfRoad + this.roadType.shoulderWidth;
    if (dx <= halfRoad) {
      return { surface: 'asphalt', grip: 1.0, distFromCenter: dx, roadCenterX: cx };
    }
    if (dx <= halfShoulder) {
      return { surface: 'shoulder', grip: 0.84, distFromCenter: dx, roadCenterX: cx };
    }
    const biome = this.getBiomeAt(z);
    return {
      surface: biome === 'desert' ? 'sand' : 'grass',
      grip: biome === 'desert' ? 0.62 : 0.68,
      distFromCenter: dx,
      roadCenterX: cx,
    };
  }

  getTerrainHeight(x, z) {
    const roadX = this.getRoadCenterX(z);
    const roadY = this.getRoadElevation(z);
    const dist = Math.abs(x - roadX);
    const halfRoad = this.roadType.width * 0.5 + this.roadType.shoulderWidth;

    if (dist <= halfRoad) {
      return roadY;
    }

    const noise = (fbm2D(this.seed, x * 0.006, z * 0.006, 3) - 0.45) * 42;
    const biome = this.getBiomeAt(z);
    const hillAmp = biome === 'mountain' ? 1.85 : biome === 'desert' ? 0.8 : 1.0;
    const blend = smoothstep(halfRoad, halfRoad + 28, dist);
    return lerp(roadY, roadY + noise * hillAmp, blend);
  }

  /** Finite-difference gradient of the same distance field used by surfaces. */
  getRoadDistanceGradient(x, z) {
    const epsilon = 0.05;
    const dx = (this.getDistanceToRoad(x + epsilon, z) - this.getDistanceToRoad(x - epsilon, z)) / (2 * epsilon);
    const dz = (this.getDistanceToRoad(x, z + epsilon) - this.getDistanceToRoad(x, z - epsilon)) / (2 * epsilon);
    const length = Math.hypot(dx, dz);
    return length > 1e-6 ? [dx / length, dz / length] : [1, 0];
  }

  getRoadsideClearance(type) {
    if (type === 'pole') return 6;
    if (type === 'sign') return 4;
    if (type === 'building') return 8;
    if (type === 'tree' || type === 'cactus') return 3;
    return 2;
  }

  /** Move a prop out along the distance-field gradient, not a segment normal. */
  ensureRoadsideClearance(prop) {
    const shoulderEdge = this.roadType.width * 0.5 + this.roadType.shoulderWidth;
    const required = shoulderEdge + this.getRoadsideClearance(prop.type);
    for (let iteration = 0; iteration < 12; iteration++) {
      const distance = this.getDistanceToRoad(prop.x, prop.z);
      if (distance >= required - 1e-6) break;
      const [gx, gz] = this.getRoadDistanceGradient(prop.x, prop.z);
      const step = Math.max(0.05, required - distance + 0.05);
      prop.x += gx * step;
      prop.z += gz * step;
    }
    prop.y = this.getTerrainHeight(prop.x, prop.z);
    return prop;
  }

  getRoadsidePropsForSegment(segIndex, segLength = 24) {
    const zStart = segIndex * segLength;
    const rng = mulberry32(this.seed ^ Math.imul(segIndex, 2654435761));
    const props = [];
    const halfRoad = this.roadType.width * 0.5 + this.roadType.shoulderWidth;
    const biome = this.getBiomeAt(zStart);

    // Light poles / mileposts
    if (segIndex % 2 === 0) {
      const side = segIndex % 4 === 0 ? -1 : 1;
      const z = zStart + segLength * 0.5;
      const cx = this.getRoadCenterX(z);
      const x = cx + side * (halfRoad + 1.8);
      props.push(this.ensureRoadsideClearance({
        type: 'pole',
        x,
        y: this.getTerrainHeight(x, z),
        z,
        scale: 1,
      }));
    }

    // Trees, cacti, boulders, or distant buildings
    const count = biome === 'desert' ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const side = rng() < 0.5 ? -1 : 1;
      const offset = halfRoad + 6 + rng() * 68;
      const z = zStart + rng() * segLength;
      const cx = this.getRoadCenterX(z);
      const x = cx + side * offset;
      const y = this.getTerrainHeight(x, z);
      const roll = rng();
      let type = 'tree';
      if (biome === 'desert') {
        type = roll < 0.55 ? 'cactus' : 'rock';
      } else if (offset > 34 && roll < 0.22) {
        type = 'building';
      } else if (roll < 0.14) {
        type = 'rock';
      }
      props.push(this.ensureRoadsideClearance({
        type,
        x,
        y,
        z,
        scale: 0.75 + rng() * 0.9,
        yaw: rng() * Math.PI * 2,
      }));
    }

    // Occasional highway sign
    if (Math.abs(segIndex) % 14 === 5) {
      const z = zStart + segLength * 0.5;
      const cx = this.getRoadCenterX(z);
      const x = cx + (halfRoad + 2.6);
      props.push(this.ensureRoadsideClearance({ type: 'sign', x, y: this.getTerrainHeight(x, z), z, scale: 1 }));
    }

    return props;
  }

  getDistanceToRoad(x, z) {
    return clamp(Math.abs(x - this.getRoadCenterX(z)), 0, 10000);
  }
}
