import townLayout from './data/town-layout.json' with { type: 'json' }

// Walkable square: wide enough to take in Lantern Loop east of the creek (see lane-layout.js).
export const WORLD_LIMIT = 82

// Building spots follow Ruby's map (LaRobotica-Map-18-12-2026.pdf), north up, fountain plaza at the centre.
// They live in src/data/town-layout.json so the Unreal town can load the same layout.
export const buildings = townLayout.buildings

export function faceFrame(building) {
  const len = Math.hypot(building.x, building.z) || 1
  const nx = building.x / len
  const nz = building.z / len
  const half = (building.w / 2) * Math.abs(nx) + (building.d / 2) * Math.abs(nz)
  const fx = -nx
  const fz = -nz
  return {
    fx,
    fz,
    tx: -nz,
    tz: nx,
    half,
    rot: Math.atan2(fx, fz),
  }
}

export function facePoint(building, out = 0.9, lateral = 0, y = 0) {
  const frame = faceFrame(building)
  return {
    x: building.x + frame.fx * (frame.half + out) + frame.tx * lateral,
    y,
    z: building.z + frame.fz * (frame.half + out) + frame.tz * lateral,
    rot: frame.rot,
  }
}

export function plazaSpot(building, lateral = 0, gap = 0.9) {
  const point = facePoint(building, gap, lateral)
  return [point.x, point.z]
}

export function buildingGap(a, b) {
  const dx = Math.abs(a.x - b.x) - a.w / 2 - b.w / 2
  const dz = Math.abs(a.z - b.z) - a.d / 2 - b.d / 2
  if (dx > 0 && dz > 0) return Math.hypot(dx, dz)
  return Math.max(dx, dz)
}
