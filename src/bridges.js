// Highway bridge decks at crossings (task 2.2.2.2, issue #32).
// Pure module — no three.js, no DOM. At each 720 m highway x highway
// crossing, ONE through-highway passes over the other on a bridge deck;
// the choice of overpass axis is a deterministic function of the crossing
// lattice indices + world seed. The underpass highway and the at-grade
// interchange ramps (src/interchanges.js) stay at terrain height; ramp
// merges land outside the deck span, so nothing else changes height.
//
// Elevation is AXIS-AWARE because a heightfield cannot represent two
// levels at the same (x,z): the deck of a 'z' overpass (highway running
// along z) exists only inside its corridor, and the crossing 'x' highway
// at the same xz stays at grade. Vehicle placement blends the two axes
// by heading in the renderer; road ribbons use their own axis.
import { hash2 } from './rng.js';
import { HIGHWAY_SPACING } from './interchanges.js';

export const BRIDGE_SPAN_HALF = 45; // metres each side of centreline
export const BRIDGE_DECK_HEIGHT = 5.5; // metres above local ground at centre
export const BRIDGE_HALF_WIDTH = 10.5; // highway half-width corridor
export const BRIDGE_EDGE_FEATHER = 1.5; // lateral taper beyond the corridor

// 'z' = the highway running along z passes over; 'x' = along x passes over.
export function bridgeOverAxis(cx, cz, seed = 0) {
  const i = Math.round(cx / HIGHWAY_SPACING);
  const j = Math.round(cz / HIGHWAY_SPACING);
  return hash2(i, j, (Math.floor(seed) ^ 0x62d1) >>> 0) < 0.5 ? 'z' : 'x';
}

const smooth1 = (t) => t * t * (3 - 2 * t); // smoothstep 0..1

// Deck elevation (m above base ground) at (x,z) for traffic on a highway
// whose travel axis is `axis` ('x' or 'z'). 0 outside every deck span and
// everywhere on the underpass axis. Cosine profile along the span
// (zero slope at centre peak and at both ends, so ribbons meet grade
// without a seam); lateral feather past the corridor edge so a vehicle
// sliding off the deck edge lowers over ~1.5 m instead of snapping.
export function bridgeElevationAt(x, z, axis, seed = 0) {
  if (axis !== 'x' && axis !== 'z') return 0;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
  const cx = Math.round(x / HIGHWAY_SPACING) * HIGHWAY_SPACING;
  const cz = Math.round(z / HIGHWAY_SPACING) * HIGHWAY_SPACING;
  if (bridgeOverAxis(cx, cz, seed) !== axis) return 0;
  const along = axis === 'z' ? z - cz : x - cx;
  const perp = axis === 'z' ? x - cx : z - cz;
  const tAlong = Math.abs(along) / BRIDGE_SPAN_HALF;
  if (tAlong >= 1) return 0;
  const pAbs = Math.abs(perp);
  if (pAbs >= BRIDGE_HALF_WIDTH + BRIDGE_EDGE_FEATHER) return 0;
  const bump = 0.5 * (1 + Math.cos(Math.PI * tAlong));
  const feather = pAbs <= BRIDGE_HALF_WIDTH
    ? 1
    : 1 - smooth1((pAbs - BRIDGE_HALF_WIDTH) / BRIDGE_EDGE_FEATHER);
  return BRIDGE_DECK_HEIGHT * bump * feather;
}
