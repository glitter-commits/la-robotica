// Who lives where on Gum-Tree Lantern Lane.
// src/data/lantern-lane.json is the default order. Moves made in the game are saved in this
// browser only (localStorage), so the data file never changes and "Back to default" always works.
// exportHomes() gives the current order in the same shape as lantern-lane.json, so Unreal can read it.
import lanternLane from './data/lantern-lane.json' with { type: 'json' }

const STORAGE_KEY = 'larobotica.homes.v1'
const defaults = lanternLane.homes.map((home) => ({ ...home }))
const listeners = new Set()

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return {
      moves: saved.moves && typeof saved.moves === 'object' ? saved.moves : {},
      wandering: Boolean(saved.wandering),
      lastWanderDay: saved.lastWanderDay ?? null,
    }
  } catch {
    return { moves: {}, wandering: false, lastWanderDay: null }
  }
}

let state = load()
let cache = null

function save() {
  cache = null
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Private browsing or storage full: moves still work until the page reloads.
  }
  for (const listener of listeners) listener()
}

// Current homes, house 1 first. Each saved move maps a house number to a resident id.
export function getHomes() {
  if (cache) return cache
  const byId = Object.fromEntries(defaults.map((home) => [home.id, home]))
  cache = defaults.map((home) => {
    const who = byId[state.moves[home.house]] ?? home
    return { ...who, house: home.house } // keeps optional style/tint/mirror with the resident when they move
  })
  return cache
}

export function houseOf(id) {
  return getHomes().find((home) => home.id === id)?.house ?? null
}

export function swapHomes(houseA, houseB) {
  if (houseA === houseB) return
  const homes = getHomes()
  const a = homes.find((home) => home.house === houseA)
  const b = homes.find((home) => home.house === houseB)
  if (!a || !b) return
  state.moves[houseA] = b.id
  state.moves[houseB] = a.id
  // Drop entries that match the default again, so a clean state stays clean.
  for (const home of defaults) if (state.moves[home.house] === home.id) delete state.moves[home.house]
  save()
  return { moved: [b.name, a.name] }
}

export function resetHomes() {
  state.moves = {}
  save()
}

export function isMoved() {
  return Object.keys(state.moves).length > 0
}

export function neighboursWander() {
  return state.wandering
}

export function setNeighboursWander(on) {
  state.wandering = Boolean(on)
  save()
}

// When "neighbours move on their own" is on, two neighbours may swap homes once a day
// (about one day in three). No penalties, nothing lost: it's only a new address.
export function maybeNeighbourMove(today = new Date().toISOString().slice(0, 10)) {
  if (!state.wandering || state.lastWanderDay === today) return null
  state.lastWanderDay = today
  if (Math.random() > 1 / 3) {
    save()
    return null
  }
  const homes = getHomes()
  const first = Math.floor(Math.random() * homes.length)
  let second = Math.floor(Math.random() * (homes.length - 1))
  if (second >= first) second += 1
  const a = homes[first]
  const b = homes[second]
  swapHomes(a.house, b.house)
  return `${a.name} moved into house ${b.house} and ${b.name} moved into house ${a.house}.`
}

export function exportHomes() {
  return {
    street: lanternLane.street,
    order: lanternLane.order,
    source: isMoved() ? 'moved in the web town' : lanternLane.source,
    homes: getHomes(),
  }
}

export function onHomesChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
