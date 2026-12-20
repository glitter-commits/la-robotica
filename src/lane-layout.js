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

// ---- Walking home: routes between the village and Loop front doors ----
// Residents keep to the lane, cross the creek on the footbridge and follow the ring road,
// so nobody wades the creek or cuts through a neighbour's house.

const LANE_TURN = { x: LANE.points[1][0], z: 0 }
const BRIDGE_Z = (BRIDGE.z0 + BRIDGE.z1) / 2
const BRIDGE_WEST = { x: CREEK.x0 - 2.2, z: BRIDGE_Z }
const BRIDGE_EAST = { x: LANE.points[1][0], z: BRIDGE_Z }
const LOOP_ENTRY = onEllipse(Math.PI, 0)
// How far out from the road centreline a resident stands at their front door.
const DOOR_EXTRA = HOUSE_SET_BACK - 2.3

// The spot on the path just in front of house n, facing the front door.
export function doorSpot(n) {
  const angle = houseAngle(n)
  const at = onEllipse(angle, DOOR_EXTRA)
  const ox = Math.cos(angle) / (LOOP.a + DOOR_EXTRA)
  const oz = Math.sin(angle) / (LOOP.b + DOOR_EXTRA)
  return { x: at.x, z: at.z, facing: Math.atan2(ox, oz) }
}

// East of the creek counts as the Loop side.
export function onLoopSide(x) {
  return x > (CREEK.x0 + CREEK.x1) / 2
}

// Inside the ring of homes (road, green, front paths), as opposed to the lane out west.
function inRing(p) {
  const u = (p.x - LOOP.x) / (LOOP.a + HOUSE_SET_BACK + 0.5)
  const v = (p.z - LOOP.z) / (LOOP.b + HOUSE_SET_BACK + 0.5)
  return u * u + v * v < 1
}

function ringAngleOf(x, z) {
  return Math.atan2((z - LOOP.z) / LOOP.b, (x - LOOP.x) / LOOP.a)
}

// Points along the ring road from angle a to angle b, the short way round.
function ringPath(a, b) {
  const delta = Math.atan2(Math.sin(b - a), Math.cos(b - a))
  const steps = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 7)))
  const points = []
  for (let i = 1; i <= steps; i += 1) points.push(onEllipse(a + (delta * i) / steps, 0))
  return points
}

// Waypoints (not including `from`, ending at `to`) for a walk anywhere in town.
// Close to the Loop, a point is treated by its ring angle; in the village it walks straight.
export function routeBetween(from, to) {
  const fromLoop = onLoopSide(from.x)
  const toLoop = onLoopSide(to.x)
  const route = []
  const intoRing = (p) => (inRing(p) ? [LOOP_ENTRY, ...ringPath(Math.PI, ringAngleOf(p.x, p.z))] : [])
  if (fromLoop && inRing(from)) {
    const a = ringAngleOf(from.x, from.z)
    if (toLoop && inRing(to)) route.push(...ringPath(a, ringAngleOf(to.x, to.z)))
    else route.push(...ringPath(a, Math.PI), LANE_TURN, ...(toLoop ? [] : [BRIDGE_EAST, BRIDGE_WEST]))
  } else if (fromLoop) {
    // On the lane between the footbridge and the Loop.
    if (toLoop) route.push(LANE_TURN, ...intoRing(to))
    else route.push(BRIDGE_EAST, BRIDGE_WEST)
  } else if (toLoop) {
    route.push(BRIDGE_WEST, BRIDGE_EAST, LANE_TURN, ...intoRing(to))
  }
  route.push({ x: to.x, z: to.z })
  return route.map((p) => ({ x: p.x, z: p.z }))
}
