import scheduleData from './data/town-schedule.json' with { type: 'json' }
import { buildings, faceFrame, facePoint } from './places.js'
import { getHomes, houseOf } from './homes.js'
import { doorSpot } from './lane-layout.js'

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

// A schedule slot can name its place id directly ("place": "home:gwenyth" for a visit to
// someone else's house); otherwise the free-text location is matched by placeKey.
export function slotPlace(entry) {
  if (typeof entry.place === 'string' && (entry.place.startsWith('home:') || byId[entry.place])) return entry.place
  return placeKey(entry.location)
}

function spotFor(key, id, lateral) {
  if (key.startsWith('home:')) {
    // Visiting someone else's house: stand beside their door, not on it.
    const host = key.slice(5)
    const door = spotFor('home', host, lateral)
    if (host === id) return door
    const side = 1.2 + Math.max(0, lateral)
    return { x: door.x + Math.cos(door.facing) * side, z: door.z - Math.sin(door.facing) * side, facing: door.facing }
  }
  if (key === 'home') {
    // Home is their house on Lantern Loop (from lantern-lane.json plus any moves made in Homes).
    const house = houseOf(id)
    if (house) return { ...doorSpot(house), house }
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

// Wind-down: late in the evening (from 8 PM; a town hour is 20 seconds, and the walk takes a few), anyone who sleeps at home starts the walk back
// to the Loop, so the lane empties out before night instead of everyone teleporting at 10 PM.
const WIND_DOWN = 20
// Morning: sleepers stay in until this hour, then head out to work.
const WAKE_UP = 7

function sleepsAtHome(resident) {
  return placeKey(resident.schedule.night.location) === 'home'
}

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
    let entry = chilling
      ? { location: 'Music complex: sesh & rap den', activity: 'Hangs out at the chill spot', status: 'sesh' }
      : resident.schedule[name]
    const late = typeof hour === 'number' && name === 'evening' && hour >= WIND_DOWN
    const early = typeof hour === 'number' && name === 'morning' && hour < WAKE_UP
    if (!chilling && sleepsAtHome(resident) && (late || early)) {
      entry = late
        ? { location: resident.schedule.night.location, activity: 'Walking home to Lantern Loop', status: 'idle' }
        : { location: resident.schedule.night.location, activity: 'Still asleep at home', status: 'sleeping' }
    }
    const key = chilling ? townLayout.chillSpot.building : slotPlace(entry)
    const slotKey = key === 'home' ? `home:${id}` : key
    const slot = counts[slotKey] ?? 0
    counts[slotKey] = slot + 1
    const point = spotFor(key, id, (slot - 1) * 1.15)
    routines[id] = {
      ...point,
      key: `${name}|${entry.location}|${entry.status}|${point.x.toFixed(1)},${point.z.toFixed(1)}`,
      inside: Boolean(point.house) && entry.status === 'sleeping',
      block: name,
      activity: entry.activity,
      status: entry.status,
      location: entry.location,
    }
  }
  // Loop residents with no schedule yet (Gemma, Alannah): a plain day at their workplace,
  // home to the Loop for the night, so they don't stand in one spot around the clock.
  for (const home of getHomes()) {
    const id = home.id
    if (routines[id] || id === 'nova-kandy' || !homeBuilding[id]) continue
    const work = byId[homeBuilding[id]]
    const late = typeof hour === 'number' && name === 'evening' && hour >= WIND_DOWN
    const early = typeof hour === 'number' && name === 'morning' && hour < WAKE_UP
    const atHome = name === 'night' || late || early
    const point = atHome ? spotFor('home', id, 0) : spotFor(work.id, id, 0.6)
    const status = name === 'night' || early ? 'sleeping' : atHome ? 'idle' : 'working'
    const activity = name === 'night' || early ? 'Asleep at home' : late ? 'Walking home to Lantern Loop' : `At ${work.name}`
    routines[id] = {
      ...point,
      key: `${name}|${atHome ? 'home' : work.id}|${status}|${point.x.toFixed(1)},${point.z.toFixed(1)}`,
      inside: Boolean(point.house) && status === 'sleeping',
      block: name,
      activity,
      status,
      location: atHome ? 'Home' : work.name,
    }
  }
  return routines
}
