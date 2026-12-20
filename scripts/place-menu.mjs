// Builds src/data/place-menu.json: the menu of real places residents can pick from
// when they plan their own day (the Unreal autonomy work), plus each resident's usual
// day from town-schedule.json mapped onto those place ids as the fallback.
// Everything here is derived from the other data files. Edit those, then run:
//   node scripts/place-menu.mjs           (rewrite the menu)
//   node scripts/place-menu.mjs --check   (fail if the menu is out of date)
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { residentId, slotPlace } from '../src/schedule.js'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (name) => JSON.parse(fs.readFileSync(`src/data/${name}.json`, 'utf8'))
const layout = read('town-layout')
const lane = read('lantern-lane')
const interiors = read('interiors')
const schedule = read('town-schedule')
const autonomy = read('autonomy')
const firstGen = new Set(autonomy.firstGeneration.residents)

const BLOCKS = ['morning', 'afternoon', 'evening', 'night']
const homeName = Object.fromEntries(lane.homes.map((home) => [home.id, home.name]))
const siteOf = {}
for (const site of layout.unrealSites) for (const id of site.members) siteOf[id] = site.name

function interiorFor(id) {
  const room = interiors.interiors[id]
  return room ? { name: room.name.replace(/\s+/g, ' ').trim(), template: room.template } : null
}

// Where a schedule location lands, as a place id plus an optional spot inside it.
function placeFor(slot, id) {
  if (slot.place?.startsWith('round:')) return { place: slot.place }
  const key = slotPlace(slot)
  if (key === 'home') return { place: `home:${id}` }
  if (key === 'stage') return { place: 'cafe', spot: 'open-mic stage' }
  return { place: key }
}

const regulars = {}
const unmatched = []
const residents = []
const scheduled = new Set()
for (const entry of schedule.residents) {
  const id = residentId(entry.id)
  scheduled.add(id)
  const usualDay = {}
  for (const block of BLOCKS) {
    const slot = entry.schedule[block]
    if (!slot) continue
    const where = placeFor(slot, id)
    if (where.place === 'plaza' && !slot.place && !/plaza|fountain/i.test(slot.location)) {
      unmatched.push({ resident: id, block, location: slot.location })
    }
    usualDay[block] = { ...where, status: slot.status, activity: slot.activity, from: slot.location }
    if (!where.place.startsWith('round:')) {
      ;((regulars[where.place] ??= {})[block] ??= []).includes(id) || regulars[where.place][block].push(id)
    }
  }
  const menu = [...new Set([
    ...BLOCKS.map((block) => usualDay[block]?.place).filter(Boolean),
    homeName[id] ? `home:${id}` : null,
    layout.chillSpot.residents.includes(id) ? layout.chillSpot.building : null,
  ].filter(Boolean))]
  residents.push({
    id,
    name: homeName[id] ?? entry.name,
    house: lane.homes.find((home) => home.id === id)?.house ?? null,
    player: id === 'nova-kandy',
    firstGeneration: firstGen.has(id),
    menu,
    usualDay,
  })
}
// A round (Nova's morning) visits every other resident at their post for that block.
for (const resident of residents) {
  for (const [block, slot] of Object.entries(resident.usualDay)) {
    if (!slot.place.startsWith('round:')) continue
    const roundBlock = slot.place.slice(6)
    slot.stops = residents
      .filter((other) => other.id !== resident.id && other.usualDay?.[roundBlock])
      .sort((a, b) => (a.house ?? 99) - (b.house ?? 99))
      .map((other) => ({ resident: other.id, place: other.usualDay[roundBlock].place }))
    for (const stop of slot.stops) if (!resident.menu.includes(stop.place)) resident.menu.push(stop.place)
  }
  resident.menu = resident.menu.filter((place) => !place.startsWith('round:'))
}
for (const home of lane.homes) {
  if (scheduled.has(home.id)) continue
  residents.push({ id: home.id, name: home.name, house: home.house, player: false, firstGeneration: firstGen.has(home.id), menu: [`home:${home.id}`], usualDay: null })
}
residents.sort((a, b) => (a.house ?? 99) - (b.house ?? 99) || a.id.localeCompare(b.id))

const chill = layout.chillSpot
const places = [
  { id: 'plaza', name: 'Fountain plaza', kind: 'plaza', public: true, x: 0, z: 0, unrealSite: null, interior: null, hours: null },
  ...layout.buildings.map((building) => ({
    id: building.id,
    name: building.name,
    kind: building.kind,
    public: true,
    x: building.x,
    z: building.z,
    unrealSite: siteOf[building.id] ?? null,
    interior: interiorFor(building.id),
    hours: building.id === chill.building
      ? { from: chill.from, to: chill.to, what: 'chill spot', residents: chill.residents }
      : null,
    actions: layout.placeActions?.[building.id] ?? [],
  })),
  ...lane.homes.map((home) => ({
    id: `home:${home.id}`,
    name: `${home.name}'s home`,
    kind: 'home',
    public: false,
    house: home.house,
    resident: home.id,
    interior: interiorFor(`home:${home.id}`),
    hours: null,
  })),
].map((place) => ({ ...place, regulars: regulars[place.id] ?? {} }))

// Role tags: each resident's "can" list is every place action open to them ("place/action").
for (const resident of residents) {
  resident.can = places.flatMap((place) => (place.actions ?? [])
    .filter((action) => action.who === 'anyone' || action.who.includes(resident.id))
    .map((action) => `${place.id}/${action.id}`))
}

const menu = {
  about: 'Generated by scripts/place-menu.mjs from town-layout.json, lantern-lane.json, interiors.json, town-schedule.json and autonomy.json. Do not edit by hand: change those files and run node scripts/place-menu.mjs. Places are the menu residents pick daily stops from (homes are private, everything else is public). usualDay is each resident\'s schedule mapped onto place ids, the fallback when a resident has no plan; a round:<block> stop lists everyone it visits. firstGeneration marks the residents who run their own day first (autonomy.json). actions are role tags from town-layout.json placeActions; can lists the place/action pairs each resident may pick. House numbers come from lantern-lane.json and can change.',
  blocks: BLOCKS,
  places,
  residents,
  unmatched,
}
const text = `${JSON.stringify(menu, null, 2)}\n`
const target = 'src/data/place-menu.json'
if (process.argv.includes('--check')) {
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''
  if (current !== text) {
    console.error(`${target} is out of date: run node scripts/place-menu.mjs`)
    process.exit(1)
  }
  console.log(`${target} is up to date (${places.length} places, ${residents.length} residents)`)
} else {
  fs.writeFileSync(target, text)
  console.log(`Wrote ${target}: ${places.length} places, ${residents.length} residents, ${unmatched.length} unmatched schedule spots`)
}
