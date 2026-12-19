import scheduleData from './data/town-schedule.json' with { type: 'json' }
import { buildings, faceFrame, facePoint } from './places.js'

const byId = Object.fromEntries(buildings.map((building) => [building.id, building]))

const homeBuilding = {
  dirk: 'workshop',
  kojima: 'editing',
  glados: 'town-hall',
  wheatley: 'cafe',
  'walter-mercado': 'observatory',
  'moira-rose': 'records',
  'elle-woods': 'town-hall',
  'dr-house': 'clinic',
  'adore-delano': 'greenhouse',
  'lil-wayne': 'cafe',
  deadmau5: 'studio',
  zendaya: 'creative',
  'joe-goldberg': 'library',
  'ruby-da-cherry': 'sesh',
  'bon-scott': 'record-shop',
  nyx: 'den',
  gwenyth: 'nook',
  gemma: 'townlink-desk',
  alannah: 'clock-bench',
}

export function residentId(id) {
  if (id === 'elle-woods-v2') return 'elle-woods'
  return id
}

export function placeKey(location) {
  const text = location.toLowerCase()
  if (text.includes('home')) return 'home'
  if (text.includes('open-mic') || text.includes('open mic')) return 'stage'
  if (text.includes('sesh')) return 'sesh'
  if (text.includes('music') && text.includes('records')) return 'record-shop'
  if (text.includes('records')) return 'records'
  if (text.includes('film') || text.includes('editing')) return 'editing'
  if (text.includes('library')) return 'library'
  if (text.includes('townlink') || text.includes('newsroom')) return 'townlink-desk'
  if (text.includes('clock')) return 'clock-bench'
  if (text.includes('workshop')) return 'workshop'
  if (text.includes('town hall')) return 'town-hall'
  if (text.includes('cafe')) return 'cafe'
  if (text.includes('observatory')) return 'observatory'
  if (text.includes('clinic')) return 'clinic'
  if (text.includes('greenhouse')) return 'greenhouse'
  if (text.includes('studio')) return 'studio'
  if (text.includes('coding den') || text.includes('witchy')) return 'den'
  if (text.includes('repair') || text.includes('main street')) return 'nook'
  return 'plaza'
}

function spotFor(key, id, lateral) {
  if (key === 'home') {
    const building = byId[homeBuilding[id]] ?? byId.workshop
    const frame = faceFrame(building)
    return {
      x: building.x - frame.fx * (frame.half + 2.2) + frame.tx * lateral,
      z: building.z - frame.fz * (frame.half + 2.2) + frame.tz * lateral,
      facing: Math.atan2(frame.fx, frame.fz),
    }
  }
  if (key === 'stage') {
    const point = facePoint(byId.cafe, 2.15, lateral)
    return { x: point.x, z: point.z, facing: point.rot + Math.PI }
  }
  if (key === 'plaza') {
    const angle = lateral
    return {
      x: Math.sin(angle) * 5.4,
      z: Math.cos(angle) * 5.4,
      facing: Math.atan2(-Math.sin(angle), -Math.cos(angle)),
    }
  }
  const building = byId[key] ?? byId.workshop
  const point = facePoint(building, 1.15, lateral)
  return {
    x: point.x,
    z: point.z,
    facing: Math.atan2(building.x - point.x, building.z - point.z),
  }
}

// Ruby's map: the Music Complex chill spot runs 3 to 10 PM with Rue, Ruby da Cherry, Lil Wayne and Nova.
// Nova is the player, so the other three gather at the sesh & rap den in those hours.
import townLayout from './data/town-layout.json' with { type: 'json' }
const { from, to, residents } = townLayout.chillSpot
const CHILL_SPOT = { start: Number(from.split(':')[0]), end: Number(to.split(':')[0]), ids: new Set(residents) }

export function routinesFor(block, hour) {
  const name = block === 'morning' || block === 'afternoon' || block === 'evening' || block === 'night'
    ? block
    : 'afternoon'
  const counts = {}
  const routines = {}
  for (const resident of scheduleData.residents) {
    const id = residentId(resident.id)
    if (id === 'nova-kandy') continue
    const chilling = typeof hour === 'number' && hour >= CHILL_SPOT.start && hour < CHILL_SPOT.end && CHILL_SPOT.ids.has(id)
    const entry = chilling
      ? { location: 'Music complex: sesh & rap den', activity: 'Hangs out at the chill spot', status: 'sesh' }
      : resident.schedule[name]
    const key = chilling ? townLayout.chillSpot.building : placeKey(entry.location)
    const slotKey = key === 'home' ? `home:${id}` : key
    const slot = counts[slotKey] ?? 0
    counts[slotKey] = slot + 1
    const point = spotFor(key, id, (slot - 1) * 1.15)
    routines[id] = {
      ...point,
      block: name,
      activity: entry.activity,
      status: entry.status,
      location: entry.location,
    }
  }
  return routines
}
