// Where Lantern Loop, Gum-Tree Lantern Lane, the creek and the footbridge sit in the web town.
// Plain numbers only (no three.js) so the minimap and the scene can share them.
// Follows Ruby's map (LaRobotica-Map-18-12-2026.pdf): the lane runs east along the south of the
// village, crosses the creek on a footbridge, then meets the Loop on its west side between houses 1 and 20.
// House numbers come from src/data/lantern-lane.json via homes.js; nothing here names a resident.

// Ring road centreline: an ellipse around the residential green.
export const LOOP = { x: 62, z: 0, a: 10, b: 14, road: 3.2 }
// Homes sit this far outside the road centreline, facing in.
export const HOUSE_SET_BACK = 5.5
export const HOUSE_COUNT = 20
const SPACING = (16.5 * Math.PI) / 180
const ENTRY_GAP = (Math.PI * 2 - SPACING * (HOUSE_COUNT - 1)) / 2

// Gum-Tree Lantern Lane, west to east, ending at the Loop's west kerb.
export const LANE = {
  width: 3,
  points: [
    [-33, -24],
    [43.8, -24],
    [43.8, 0],
    [LOOP.x - LOOP.a - LOOP.road / 2 + 0.2, 0],
  ],
}

// The creek runs north-south; the footbridge carries the lane over it.
export const CREEK = { x0: 39.4, x1: 42.2, z0: -84, z1: 84 }
export const BRIDGE = { z0: -25.7, z1: -22.3 }

// The walkable square grows to take in the Loop.
export const WALK_LIMIT = 82

// Angle on the ellipse for house n (1..20), clockwise from the lane entry on the west side.
export function houseAngle(n) {
  return Math.PI - ENTRY_GAP - (n - 1) * SPACING
}

export function onEllipse(angle, extra = 0) {
  return {
    x: LOOP.x + (LOOP.a + extra) * Math.cos(angle),
    z: LOOP.z + (LOOP.b + extra) * Math.sin(angle),
  }
}

// Plot for house n: centre, and the yaw that turns a model's +z front toward the road.
export function housePlot(n) {
  const angle = houseAngle(n)
  const at = onEllipse(angle, HOUSE_SET_BACK)
  const nx = -Math.cos(angle) / (LOOP.a + HOUSE_SET_BACK)
  const nz = -Math.sin(angle) / (LOOP.b + HOUSE_SET_BACK)
  return { x: at.x, z: at.z, angle, rot: Math.atan2(nx, nz) }
}

// True when (x, z) is on the lane corridor, so village trees and lamps keep off it.
export function onLane(x, z, pad = 0) {
  const half = LANE.width / 2 + pad
  const pts = LANE.points
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [ax, az] = pts[i]
    const [bx, bz] = pts[i + 1]
    const dx = bx - ax
    const dz = bz - az
    const len2 = dx * dx + dz * dz
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2))
    if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < half) return true
  }
  return false
}
