// Cross-file checks on src/data, runnable in the cloud (no Unreal Alt/ folder needed).
// Fails on broken links between files; prints notes for gaps that need Ruby's call.
//   node scripts/check-data.mjs
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { placeKey, residentId } from '../src/schedule.js'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (name) => JSON.parse(fs.readFileSync(`src/data/${name}.json`, 'utf8'))
const layout = read('town-layout')
const lane = read('lantern-lane')
const interiors = read('interiors')
const webInteriors = read('web-interiors')
const schedule = read('town-schedule')
const autonomy = read('autonomy')

const failures = []
const notes = []
const expect = (ok, message) => { if (!ok) failures.push(message) }

// Lantern Lane: 20 residents, houses 1 to 20, no repeats.
const residentIds = new Set(lane.homes.map((home) => home.id))
expect(residentIds.size === lane.homes.length, 'lantern-lane.json has a repeated resident id')
const houses = lane.homes.map((home) => home.house).sort((a, b) => a - b)
expect(houses.every((house, i) => house === i + 1), `lantern-lane.json houses should run 1 to ${lane.homes.length} with no gaps or repeats`)

// Town layout: unique building ids, every building in exactly one Unreal site.
const buildingIds = new Set(layout.buildings.map((building) => building.id))
expect(buildingIds.size === layout.buildings.length, 'town-layout.json has a repeated building id')
// Role tags: placeActions keyed by real building ids, who = "anyone" or real resident ids.
for (const [place, actions] of Object.entries(layout.placeActions ?? {})) {
  expect(buildingIds.has(place), `town-layout.json placeActions: unknown building "${place}"`)
  const seen = new Set()
  for (const action of actions) {
    expect(action.id && !seen.has(action.id), `town-layout.json placeActions.${place}: missing or repeated action id`)
    seen.add(action.id)
    const who = action.who === 'anyone' ? [] : action.who
    expect(action.who === 'anyone' || Array.isArray(who), `placeActions.${place}.${action.id}: who must be "anyone" or a list`)
    for (const id of who ?? []) expect(residentIds.has(id), `placeActions.${place}.${action.id}: unknown resident "${id}"`)
  }
}
const siteMembers = layout.unrealSites.flatMap((site) => site.members)
for (const id of siteMembers) expect(buildingIds.has(id), `unrealSites names "${id}", which is not a building`)
for (const id of buildingIds) {
  const count = siteMembers.filter((member) => member === id).length
  expect(count === 1, `building "${id}" is in ${count} Unreal sites (should be 1)`)
}
expect(buildingIds.has(layout.chillSpot.building), `chillSpot building "${layout.chillSpot.building}" is not a building`)
for (const id of layout.chillSpot.residents) expect(residentIds.has(id), `chillSpot resident "${id}" is not in lantern-lane.json`)

// Interiors: keys are building ids or home:<resident id>, templates exist.
for (const [key, room] of Object.entries(interiors.interiors)) {
  const ok = key.startsWith('home:') ? residentIds.has(key.slice(5)) : buildingIds.has(key)
  expect(ok, `interiors.json key "${key}" is not a building id or home:<resident id>`)
  expect(Boolean(interiors.templates[room.template]), `interior "${key}" uses missing template "${room.template}"`)
}
const usedTemplates = new Set(Object.values(interiors.interiors).map((room) => room.template))
for (const name of Object.keys(interiors.templates)) {
  if (!usedTemplates.has(name)) notes.push(`interiors.json template "${name}" is not used by any building yet`)
}

// Web rooms follow residents, never house numbers.
for (const [id, room] of Object.entries(webInteriors.rooms ?? {})) {
  expect(residentIds.has(id), `web-interiors.json room "${id}" is not a resident id`)
  expect(Boolean(room?.glb && room?.name), `web-interiors.json room "${id}" needs a name and glb`)
}

// Schedule: known residents, full days, valid statuses and visits, every spot lands on a real place.
const BLOCKS = ['morning', 'afternoon', 'evening', 'night']
const STATUSES = new Set(['working', 'idle', 'sesh', 'sleeping'])
const scheduled = new Set()
for (const entry of schedule.residents) {
  const id = residentId(entry.id)
  expect(residentIds.has(id), `town-schedule.json resident "${entry.id}" is not in lantern-lane.json`)
  expect(!scheduled.has(id), `town-schedule.json lists "${id}" twice`)
  scheduled.add(id)
  for (const block of BLOCKS) {
    const slot = entry.schedule?.[block]
    expect(Boolean(slot?.location && slot?.activity), `${id} has no ${block} location and activity`)
    if (!slot) continue
    expect(STATUSES.has(slot.status), `${id} ${block} status "${slot.status}" should be working, idle, sesh or sleeping`)
    for (const other of slot.visiting ?? []) {
      expect(residentIds.has(residentId(other)), `${id} ${block} visits "${other}", who is not in lantern-lane.json`)
    }
    if (slot.place !== undefined) {
      const place = String(slot.place)
      const ok = place.startsWith('home:') ? residentIds.has(place.slice(5))
        : place.startsWith('round:') ? BLOCKS.includes(place.slice(6))
        : buildingIds.has(place)
      expect(ok, `${id} ${block} place "${place}" should be a building id, home:<resident id> or round:<block>`)
    } else {
      const key = placeKey(slot.location)
      expect(key !== 'plaza' || /plaza|fountain/i.test(slot.location), `${id} ${block} location "${slot.location}" does not match any place`)
    }
  }
}
for (const home of lane.homes) {
  if (!scheduled.has(home.id)) notes.push(`${home.name} (${home.id}) has no daily schedule yet, so they only have their home on the place menu`)
}

// Autonomy: first-generation residents are real residents with a note each.
for (const id of autonomy.firstGeneration.residents) {
  expect(residentIds.has(id), `autonomy.json first-generation resident "${id}" is not in lantern-lane.json`)
  expect(Boolean(autonomy.firstGeneration.notes?.[id]), `autonomy.json has no note for first-generation resident "${id}"`)
}

// The place menu must match the files it is built from.
try {
  execFileSync(process.execPath, ['scripts/place-menu.mjs', '--check'], { stdio: 'pipe' })
} catch (error) {
  failures.push(String(error.stderr || error.message).trim())
}

// House rules (AGENTS.md section 5) in the shared data and web code.
const banned = [/kimba/i, /\bbongs?\b/i, /cherry blossom/i]
const scanned = [
  ...fs.readdirSync('src/data').filter((name) => name.endsWith('.json')).map((name) => `src/data/${name}`),
  ...fs.readdirSync('src').filter((name) => /\.(js|json|css)$/.test(name)).map((name) => `src/${name}`),
  'index.html',
]
for (const file of scanned) {
  const text = fs.readFileSync(file, 'utf8')
  for (const pattern of banned) expect(!pattern.test(text), `${file} breaks a house rule (${pattern})`)
}

for (const note of notes) console.log(`note: ${note}`)
if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log(`data checks passed (${lane.homes.length} homes, ${buildingIds.size} buildings, ${Object.keys(interiors.interiors).length} interiors, ${scheduled.size} schedules, ${scanned.length} files scanned for house rules)`)
