export const buildings = [
  { id: 'workshop', name: 'Workshop', x: 0, z: 13.2, w: 4.4, d: 3.2, h: 2.7, kind: 'house' },
  { id: 'editing', name: 'Editing room', x: 5.2, z: 13.6, w: 3.2, d: 2.6, h: 2.35, kind: 'house' },
  { id: 'library', name: 'Library', x: -5.2, z: 13.6, w: 3.4, d: 2.6, h: 2.45, kind: 'house' },
  { id: 'creative', name: 'Creative office', x: 8.8, z: 10.6, w: 2.8, d: 2.5, h: 2.3, kind: 'house' },
  { id: 'den', name: 'Coding den', x: 14.4, z: 8.4, w: 2.7, d: 2.5, h: 2.2, kind: 'den' },
  { id: 'greenhouse', name: 'Greenhouse', x: 13.2, z: 2.2, w: 3.8, d: 2.8, h: 2.15, kind: 'glass' },
  { id: 'wealth', name: 'Wealth hall', x: 13.0, z: -3.6, w: 3.3, d: 2.8, h: 2.8, kind: 'shrine' },
  { id: 'town-hall', name: 'Town hall', x: 0, z: -13.2, w: 6.4, d: 3.3, h: 3.15, kind: 'hall' },
  { id: 'records', name: 'Records room', x: 5.3, z: -13.4, w: 2.6, d: 2.5, h: 2.4, kind: 'house' },
  { id: 'clinic', name: 'Clinic', x: -8.2, z: -12.4, w: 3.3, d: 2.7, h: 2.5, kind: 'clinic' },
  { id: 'observatory', name: 'Observatory', x: 8.6, z: -12.2, w: 2.8, d: 2.8, h: 3.5, kind: 'tower' },
  { id: 'music', name: 'Music complex', x: -13.4, z: 0, w: 3.4, d: 6.8, h: 2.6, kind: 'music' },
  { id: 'cafe', name: 'Internet cafe', x: -13.3, z: 7.4, w: 3.6, d: 2.9, h: 2.45, kind: 'cafe' },
  { id: 'nook', name: 'Language nook', x: -8.6, z: 10.6, w: 2.4, d: 2.2, h: 1.35, kind: 'nook' },
]

export function plazaSpot(building, lateral = 0, gap = 0.9) {
  const len = Math.hypot(building.x, building.z) || 1
  const nx = building.x / len
  const nz = building.z / len
  const face = (building.w / 2) * Math.abs(nx) + (building.d / 2) * Math.abs(nz)
  const dist = face + gap
  const tx = -nz
  const tz = nx
  return [building.x - nx * dist + tx * lateral, building.z - nz * dist + tz * lateral]
}

export const lamps = [
  [6.2, 6.2],
  [-6.2, 6.2],
  [6.2, -6.2],
  [-6.2, -6.2],
  [0, 8.4],
  [0, -8.4],
  [8.4, 0],
  [-8.4, 0],
]

export const trees = [
  [3.4, 6.4],
  [-3.4, 6.4],
  [6.6, 3.2],
  [-6.6, 3.2],
  [3.6, -6.2],
  [-3.6, -6.2],
  [7.2, -3.4],
  [-7.2, -3.4],
  [16.2, 6.4],
  [-16.4, -5.2],
  [2.4, 16.4],
  [-16.2, 4.2],
]

export const benches = [
  { x: 3.3, z: 1.4, yaw: 0.4 },
  { x: -3.3, z: 1.4, yaw: -0.4 },
  { x: 1.5, z: -3.3, yaw: 2.4 },
  { x: -1.5, z: 3.5, yaw: -0.6 },
]
