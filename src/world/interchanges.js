/**
 * Deterministic, DOM-free interchange topology and elevation data.
 *
 * This module describes grade-separated highway junctions; it does not render
 * geometry or change the shipped infinite-grid surface function. A template
 * contains approach nodes, ramp/bridge/tunnel segments, sampled elevation
 * profiles, and explicit crossing records. All distances are metres and all
 * angles/grades are derived from the same samples.
 */

import { createRng } from '../core/rng.js';

export const INTERCHANGE_GENERATOR_VERSION = '1.0.0';
export const DEFAULT_JUNCTION_SPACING = 720;
export const DEFAULT_APPROACH_LENGTH = 180;
export const DEFAULT_BRIDGE_RISE = 6;
export const DEFAULT_TUNNEL_DEPTH = 6;
export const DEFAULT_MIN_VERTICAL_CLEARANCE = 4.5;
export const INTERCHANGE_TYPES = Object.freeze(['diamond', 'cloverleaf']);

const EPSILON = 1e-7;
const lerp = (a, b, t) => a + (b - a) * t;
const finite = (value, label) => {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite`);
  return value;
};
const positive = (value, label) => {
  finite(value, label);
  if (value <= 0) throw new Error(`${label} must be positive`);
  return value;
};

function normaliseJunction(input, roadGraph = null) {
  const source = Array.isArray(input) ? { x: input[0], z: input[1], elevation: input[2] } : input;
  if (!source || typeof source !== 'object') throw new Error('junction must be an object or [x, z] pair');
  let sample = null;
  if (roadGraph && typeof roadGraph.sample === 'function' && Number.isFinite(source.z)) {
    sample = roadGraph.sample(source.z);
  }
  const x = finite(source.x ?? sample?.x, 'junction x');
  const z = finite(source.z, 'junction z');
  const elevation = finite(source.elevation ?? source.y ?? sample?.y ?? 0, 'junction elevation');
  return {
    id: String(source.id ?? `junction-${x}-${z}`),
    x, z, elevation,
  };
}

/** Sample a road centreline and its elevation/grade profile. */
export function makeElevationProfile(from, to, {
  kind = 'ramp', rise = 0, depth = 0, segments = 8,
} = {}) {
  if (!from || !to) throw new Error('elevation profile needs two endpoints');
  for (const [name, p] of [['from', from], ['to', to]]) {
    finite(p.x, `${name} x`); finite(p.z, `${name} z`); finite(p.y, `${name} y`);
  }
  if (!Number.isInteger(segments) || segments < 1) throw new Error('segments must be a positive integer');
  finite(rise, 'bridge rise'); finite(depth, 'tunnel depth');
  if (kind === 'bridge' && rise <= 0) throw new Error('bridge rise must be positive');
  if (kind === 'tunnel' && depth <= 0) throw new Error('tunnel depth must be positive');
  if (!['ramp', 'bridge', 'tunnel'].includes(kind)) throw new Error(`unknown elevation profile kind: ${kind}`);

  const horizontalLength = Math.hypot(to.x - from.x, to.z - from.z);
  positive(horizontalLength, 'segment length');
  const samples = [];
  let distance = 0;
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    if (i > 0) {
      const previous = samples[i - 1];
      distance += Math.hypot(lerp(from.x, to.x, t) - previous.x, lerp(from.z, to.z, t) - previous.z);
    }
    const shape = Math.sin(Math.PI * t) ** 2;
    const offset = kind === 'bridge' ? rise * shape : kind === 'tunnel' ? -depth * shape : 0;
    samples.push({
      t,
      x: lerp(from.x, to.x, t),
      z: lerp(from.z, to.z, t),
      y: lerp(from.y, to.y, t) + offset,
      distance,
      grade: 0,
    });
  }
  // Central differences give useful signed grades while keeping endpoints
  // finite and tied to the actual sampled polyline.
  for (let i = 0; i < samples.length; i += 1) {
    const previous = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const run = next.distance - previous.distance;
    samples[i].grade = run > EPSILON ? (next.y - previous.y) / run : 0;
  }
  const elevations = samples.map((sample) => sample.y);
  return {
    start: from.y,
    end: to.y,
    min: Math.min(...elevations),
    max: Math.max(...elevations),
    samples,
  };
}

function makeSegment({
  id, from, to, kind = 'ramp', road = 'ramp', width = 7,
  rise = 0, depth = 0, segments = 8,
}) {
  if (!id || !from?.id || !to?.id || from.id === to.id) throw new Error('segment needs distinct endpoints and an id');
  positive(width, 'segment width');
  const elevation = makeElevationProfile(from, to, { kind, rise, depth, segments });
  return {
    id: String(id),
    from: from.id,
    to: to.id,
    kind,
    road,
    width,
    length: elevation.samples.at(-1).distance,
    limitedAccess: true,
    structure: kind === 'bridge' || kind === 'tunnel' ? kind : null,
    elevation,
    // Convenient centreline view; samples are the single source of truth.
    points: elevation.samples,
  };
}

export function createBridgeSegment(options = {}) {
  return makeSegment({ ...options, kind: 'bridge', road: options.road ?? 'highway' });
}
export function createTunnelSegment(options = {}) {
  return makeSegment({ ...options, kind: 'tunnel', road: options.road ?? 'highway' });
}
export function createRampSegment(options = {}) {
  return makeSegment({ ...options, kind: 'ramp', road: options.road ?? 'ramp' });
}

/**
 * Build one grade-separated interchange template. The two highway axes cross
 * at different elevations; ramp links form a non-crossing diamond around them.
 * Cloverleaf splits each ramp side into two links without adding crossings.
 */
export function createInterchangeTemplate(junctionInput, options = {}) {
  const nested = junctionInput && typeof junctionInput === 'object' && junctionInput.junction;
  const opts = nested ? { ...junctionInput, ...options } : { ...options, junction: junctionInput };
  const junction = normaliseJunction(opts.junction, opts.roadGraph);
  const id = String(opts.id ?? `interchange-${junction.id}`);
  const type = opts.type ?? 'diamond';
  if (!INTERCHANGE_TYPES.includes(type)) throw new Error(`unknown interchange type: ${type}`);
  const approachLength = positive(opts.approachLength ?? DEFAULT_APPROACH_LENGTH, 'approach length');
  const bridgeRise = positive(opts.bridgeRise ?? opts.rise ?? DEFAULT_BRIDGE_RISE, 'bridge rise');
  const tunnelDepth = positive(opts.tunnelDepth ?? opts.depth ?? DEFAULT_TUNNEL_DEPTH, 'tunnel depth');
  const minVerticalClearance = positive(
    opts.minVerticalClearance ?? DEFAULT_MIN_VERTICAL_CLEARANCE,
    'minimum vertical clearance',
  );
  if (bridgeRise + tunnelDepth < minVerticalClearance) {
    throw new Error('bridge/tunnel elevations do not provide the minimum vertical clearance');
  }
  const segmentsPerProfile = opts.segments ?? 8;
  if (!Number.isInteger(segmentsPerProfile) || segmentsPerProfile < 4) {
    throw new Error('segments must be an integer of at least 4');
  }
  const base = junction.elevation;
  const node = (suffix, x, z, kind = 'highway') => ({
    id: `${id}:${suffix}`, x, z, y: base, kind,
  });
  const nodes = [
    node('west', junction.x - approachLength, junction.z),
    node('east', junction.x + approachLength, junction.z),
    node('south', junction.x, junction.z - approachLength),
    node('north', junction.x, junction.z + approachLength),
    {
      id: `${id}:crossing`, x: junction.x, z: junction.z, kind: 'gradeSeparatedCrossing',
      levels: { bridge: base + bridgeRise, tunnel: base - tunnelDepth },
    },
  ];
  const bySuffix = Object.fromEntries(nodes.filter((n) => n.kind !== 'gradeSeparatedCrossing').map((n) => [n.id.split(':').at(-1), n]));
  const bridge = createBridgeSegment({
    id: `${id}:bridge`, from: bySuffix.west, to: bySuffix.east,
    rise: bridgeRise, segments: segmentsPerProfile, width: opts.highwayWidth ?? 15,
  });
  const tunnel = createTunnelSegment({
    id: `${id}:tunnel`, from: bySuffix.south, to: bySuffix.north,
    depth: tunnelDepth, segments: segmentsPerProfile, width: opts.highwayWidth ?? 15,
  });
  const segments = [bridge, tunnel];
  const sides = [
    ['west', 'north'], ['north', 'east'], ['east', 'south'], ['south', 'west'],
  ];
  const rampWidth = positive(opts.rampWidth ?? 7, 'ramp width');
  sides.forEach(([fromName, toName], index) => {
    const from = bySuffix[fromName], to = bySuffix[toName];
    if (type === 'diamond') {
      segments.push(createRampSegment({
        id: `${id}:ramp-${index + 1}`, from, to, width: rampWidth, segments: 4,
      }));
      return;
    }
    const middle = node(`ramp-${index + 1}-middle`,
      (from.x + to.x) / 2, (from.z + to.z) / 2, 'rampJunction');
    nodes.push(middle);
    segments.push(createRampSegment({
      id: `${id}:ramp-${index + 1}a`, from, to: middle, width: rampWidth, segments: 4,
    }));
    segments.push(createRampSegment({
      id: `${id}:ramp-${index + 1}b`, from: middle, to, width: rampWidth, segments: 4,
    }));
  });
  const crossing = {
    id: `${id}:crossing-record`,
    a: bridge.id,
    b: tunnel.id,
    segments: [bridge.id, tunnel.id],
    x: junction.x,
    z: junction.z,
    aElevation: base + bridgeRise,
    bElevation: base - tunnelDepth,
    verticalSeparation: bridgeRise + tunnelDepth,
    minimumVerticalClearance: minVerticalClearance,
    atGrade: false,
  };
  const template = {
    version: INTERCHANGE_GENERATOR_VERSION,
    id,
    seed: String(opts.seed ?? 'drive-america'),
    variant: opts.variant ?? 0,
    type,
    junction,
    nodes,
    segments,
    ramps: segments.filter((segment) => segment.kind === 'ramp'),
    bridges: [bridge],
    tunnels: [tunnel],
    crossings: [crossing],
    atGradeCrossings: [],
    minVerticalClearance,
  };
  assertValidInterchange(template);
  return template;
}

/** Return validation errors without throwing; generated templates are valid. */
export function validateInterchange(interchange) {
  const errors = [];
  if (!interchange || !Array.isArray(interchange.nodes) || !Array.isArray(interchange.segments)) {
    return { valid: false, errors: ['interchange needs nodes and segments arrays'] };
  }
  const nodeIds = new Set(), segmentIds = new Set();
  const nodes = new Map(), segments = new Map();
  for (const n of interchange.nodes) {
    if (!n?.id || nodeIds.has(n.id)) errors.push(`duplicate or missing node id: ${n?.id}`);
    else { nodeIds.add(n.id); nodes.set(n.id, n); }
    finiteOrError(n?.x, 'node x', errors); finiteOrError(n?.z, 'node z', errors);
    if (n?.kind !== 'gradeSeparatedCrossing') finiteOrError(n?.y, 'node y', errors);
    if (n?.kind === 'gradeSeparatedCrossing') {
      finiteOrError(n.levels?.bridge, 'crossing bridge elevation', errors);
      finiteOrError(n.levels?.tunnel, 'crossing tunnel elevation', errors);
    }
  }
  for (const segment of interchange.segments) {
    if (!segment?.id || segmentIds.has(segment.id)) errors.push(`duplicate or missing segment id: ${segment?.id}`);
    else { segmentIds.add(segment.id); segments.set(segment.id, segment); }
    if (!nodes.has(segment?.from) || !nodes.has(segment?.to)) errors.push(`segment ${segment?.id} has an unknown endpoint`);
    if (segment?.from === segment?.to) errors.push(`segment ${segment?.id} has identical endpoints`);
    finiteOrError(segment?.width, `segment ${segment?.id} width`, errors);
    finiteOrError(segment?.length, `segment ${segment?.id} length`, errors);
    if (Number.isFinite(segment?.width) && segment.width <= 0) errors.push(`segment ${segment?.id} width must be positive`);
    if (Number.isFinite(segment?.length) && segment.length <= 0) errors.push(`segment ${segment?.id} length must be positive`);
    const samples = segment?.elevation?.samples;
    if (!Array.isArray(samples) || samples.length < 2) {
      errors.push(`segment ${segment?.id} needs at least two elevation samples`);
      continue;
    }
    samples.forEach((sample, index) => {
      for (const key of ['t', 'x', 'z', 'y', 'distance', 'grade']) finiteOrError(sample?.[key], `segment ${segment.id} sample ${index} ${key}`, errors);
      if (index > 0 && sample.t <= samples[index - 1].t) errors.push(`segment ${segment.id} sample times are not increasing`);
    });
    const from = nodes.get(segment.from), to = nodes.get(segment.to);
    if (from && Math.abs(samples[0].y - from.y) > EPSILON) errors.push(`segment ${segment.id} start elevation mismatch`);
    if (to && Math.abs(samples.at(-1).y - to.y) > EPSILON) errors.push(`segment ${segment.id} end elevation mismatch`);
    if (segment.kind === 'bridge' && !(segment.elevation.max > Math.max(from?.y ?? 0, to?.y ?? 0) + EPSILON)) {
      errors.push(`bridge ${segment.id} has no positive elevation rise`);
    }
    if (segment.kind === 'tunnel' && !(segment.elevation.min < Math.min(from?.y ?? 0, to?.y ?? 0) - EPSILON)) {
      errors.push(`tunnel ${segment.id} has no negative elevation depth`);
    }
  }
  if (!Array.isArray(interchange.crossings) || interchange.crossings.length === 0) errors.push('interchange needs a grade-separated crossing');
  if (interchange.atGradeCrossings != null && !Array.isArray(interchange.atGradeCrossings)) errors.push('atGradeCrossings must be an array');
  finiteOrError(interchange.minVerticalClearance ?? DEFAULT_MIN_VERTICAL_CLEARANCE, 'minimum vertical clearance', errors);
  const crossings = Array.isArray(interchange.crossings) ? interchange.crossings : [];
  for (const crossing of crossings) {
    if (!crossing || typeof crossing !== 'object') {
      errors.push('crossing record must be an object');
      continue;
    }
    if (crossing.atGrade !== false) errors.push(`crossing ${crossing.id} must be explicitly grade separated`);
    const a = segments.get(crossing.a ?? crossing.segments?.[0]);
    const b = segments.get(crossing.b ?? crossing.segments?.[1]);
    if (!a || !b) errors.push(`crossing ${crossing.id} references an unknown segment`);
    finiteOrError(crossing.x, 'crossing x', errors);
    finiteOrError(crossing.z, 'crossing z', errors);
    finiteOrError(crossing.aElevation, 'crossing a elevation', errors);
    finiteOrError(crossing.bElevation, 'crossing b elevation', errors);
    finiteOrError(crossing.verticalSeparation, 'crossing vertical separation', errors);
    if (Number.isFinite(crossing.verticalSeparation) && crossing.verticalSeparation < (interchange.minVerticalClearance ?? DEFAULT_MIN_VERTICAL_CLEARANCE)) {
      errors.push(`crossing ${crossing.id} has insufficient vertical clearance`);
    }
    if (Number.isFinite(crossing.aElevation) && Number.isFinite(crossing.bElevation)
      && Math.abs(Math.abs(crossing.aElevation - crossing.bElevation) - crossing.verticalSeparation) > EPSILON) {
      errors.push(`crossing ${crossing.id} elevation/separation mismatch`);
    }
    if (a && b && Number.isFinite(crossing.aElevation) && Number.isFinite(crossing.bElevation)) {
      if (Math.abs(a.elevation.samples.at(-1).y - a.elevation.samples[0].y) < EPSILON
        && Math.abs(a.elevation.max - crossing.aElevation) > EPSILON) errors.push(`crossing ${crossing.id} bridge elevation mismatch`);
      if (Math.abs(b.elevation.samples.at(-1).y - b.elevation.samples[0].y) < EPSILON
        && Math.abs(b.elevation.min - crossing.bElevation) > EPSILON) errors.push(`crossing ${crossing.id} tunnel elevation mismatch`);
    }
  }
  if (Array.isArray(interchange.atGradeCrossings) && interchange.atGradeCrossings.length) errors.push('at-grade crossings are not allowed');
  return { valid: errors.length === 0, errors };
}

function finiteOrError(value, label, errors) {
  if (!Number.isFinite(value)) errors.push(`${label} must be finite`);
}

export function assertValidInterchange(interchange) {
  const result = validateInterchange(interchange);
  if (!result.valid) throw new Error(`invalid interchange: ${result.errors.join('; ')}`);
  return true;
}

function defaultJunctions({ count, spacing, origin, roadGraph, rng }) {
  const junctions = [];
  if (roadGraph) {
    for (let i = 0; i < count; i += 1) {
      const z = origin.z + (i - (count - 1) / 2) * spacing;
      const sample = roadGraph.sample(z);
      junctions.push({ id: `road-${i}`, x: sample.x, z, elevation: sample.y });
    }
    return junctions;
  }
  // Keep default junctions on a deterministic highway lattice. Seeded lattice
  // offsets vary placement without putting a junction off the highway grid.
  const offsetX = rng.int(-1, 1) * spacing;
  const offsetZ = rng.int(-1, 1) * spacing;
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  for (let i = 0; i < count; i += 1) {
    const column = i % columns, row = Math.floor(i / columns);
    junctions.push({
      id: `lattice-${row}-${column}`,
      x: origin.x + (column - (columns - 1) / 2) * spacing + offsetX,
      z: origin.z + (row - (rows - 1) / 2) * spacing + offsetZ,
      elevation: origin.elevation,
    });
  }
  return junctions;
}

function generationOptions(input, junctions, extra) {
  if (typeof input === 'string' || typeof input === 'number') {
    const options = { ...extra, seed: input };
    if (junctions && typeof junctions.sample === 'function') options.roadGraph = junctions;
    else options.junctions = junctions;
    return options;
  }
  if (input && typeof input.sample === 'function') {
    return { ...extra, roadGraph: input, junctions: junctions ?? extra.junctions };
  }
  return input ?? {};
}

/** Generate a complete deterministic network, including flattened structures. */
export function generateInterchangeNetwork(input = {}, junctionsArg, extra = {}) {
  const options = generationOptions(input, junctionsArg, extra);
  const seed = String(options.seed ?? 'drive-america');
  const rng = createRng(`${seed}:world-interchanges`);
  const spacing = positive(options.spacing ?? DEFAULT_JUNCTION_SPACING, 'junction spacing');
  const count = options.count ?? 4;
  if (!Number.isInteger(count) || count < 0 || count > 64) throw new Error('count must be an integer from 0 to 64');
  const origin = {
    x: finite(options.origin?.x ?? 0, 'origin x'),
    z: finite(options.origin?.z ?? 0, 'origin z'),
    elevation: finite(options.origin?.elevation ?? 0, 'origin elevation'),
  };
  const supplied = options.junctions;
  const junctions = (supplied ?? defaultJunctions({ count, spacing, origin, roadGraph: options.roadGraph, rng }))
    .map((junction) => normaliseJunction(junction, options.roadGraph));
  const ids = new Set();
  for (const junction of junctions) {
    if (ids.has(junction.id)) throw new Error(`duplicate junction id: ${junction.id}`);
    ids.add(junction.id);
  }
  const interchanges = junctions.map((junction, index) => {
    const type = options.type ?? INTERCHANGE_TYPES[rng.int(0, INTERCHANGE_TYPES.length - 1)];
    const bridgeRise = options.bridgeRise ?? options.rise ?? rng.range(5, 9);
    const tunnelDepth = options.tunnelDepth ?? options.depth ?? rng.range(5, 9);
    const rampWidth = options.rampWidth ?? rng.range(6, 8);
    return createInterchangeTemplate(junction, {
      id: `interchange-${index}-${junction.id}`,
      seed, variant: rng.int(0, 0xffffff), type, bridgeRise, tunnelDepth, rampWidth,
      approachLength: options.approachLength,
      highwayWidth: options.highwayWidth,
      minVerticalClearance: options.minVerticalClearance,
      segments: options.segments,
      roadGraph: options.roadGraph,
    });
  });
  return {
    version: INTERCHANGE_GENERATOR_VERSION,
    seed,
    junctions,
    interchanges,
    bridges: interchanges.flatMap((item) => item.bridges),
    tunnels: interchanges.flatMap((item) => item.tunnels),
    crossings: interchanges.flatMap((item) => item.crossings),
    atGradeCrossings: interchanges.flatMap((item) => item.atGradeCrossings),
  };
}

/** Generate only the template array for callers that do not need a network. */
export function generateInterchanges(input = {}, junctions, extra = {}) {
  return generateInterchangeNetwork(input, junctions, extra).interchanges;
}

export const createInterchangeNetwork = generateInterchangeNetwork;
export const createInterchange = createInterchangeTemplate;
export const generateInterchangeTemplates = generateInterchanges;
