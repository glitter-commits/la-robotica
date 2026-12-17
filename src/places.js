export const WORLD_LIMIT = 40

export const buildings = [
  { id: 'workshop', name: 'Workshop', x: 0, z: 32, w: 6.6, d: 4.8, h: 3.15, kind: 'garage' },
  { id: 'library', name: 'Bookshop', x: -20, z: 31, w: 5, d: 4, h: 3.05, kind: 'house' },
  { id: 'editing', name: 'Film set', x: 18, z: 31, w: 5.6, d: 4.2, h: 3, kind: 'house' },
  { id: 'creative', name: 'Creative office', x: 28, z: 19, w: 4.4, d: 3.6, h: 2.85, kind: 'house' },
  { id: 'nook', name: 'Language nook', x: -12, z: 17, w: 3.6, d: 3.2, h: 2.35, kind: 'nook' },
  { id: 'den', name: 'Coding den', x: 33, z: 6, w: 4.2, d: 3.6, h: 2.7, kind: 'den' },
  { id: 'greenhouse', name: 'Greenhouse', x: 30, z: -8, w: 5.4, d: 4, h: 2.55, kind: 'glass' },
  { id: 'observatory', name: 'Observatory', x: 12, z: -23, w: 4.2, d: 4.2, h: 3.2, kind: 'tower' },
  { id: 'records', name: 'Records room', x: 15, z: -33, w: 4.4, d: 3.6, h: 2.95, kind: 'house' },
  { id: 'town-hall', name: 'Town hall', x: 0, z: -33, w: 8.8, d: 4.6, h: 3.7, kind: 'hall' },
  { id: 'clinic', name: 'Clinic', x: -18, z: -31, w: 4.8, d: 3.8, h: 2.95, kind: 'clinic' },
  { id: 'studio', name: 'Studio', x: -32, z: -14, w: 4.8, d: 4, h: 2.9, kind: 'music' },
  { id: 'record-shop', name: 'Record shop', x: -32, z: 4, w: 4.6, d: 3.8, h: 2.8, kind: 'music' },
  { id: 'cafe', name: 'Internet cafe', x: -26, z: 20, w: 5.4, d: 4, h: 2.9, kind: 'cafe' },
  { id: 'townlink-desk', name: 'TownLink Newsroom & Signal Desk', x: -32, z: 30.5, w: 4.4, d: 3.6, h: 2.9, kind: 'cafe' },
  { id: 'sesh', name: 'Sesh den', x: -11, z: -12, w: 3.8, d: 3.2, h: 2.45, kind: 'pavilion' },
]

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
