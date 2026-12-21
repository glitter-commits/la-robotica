// Player bonds for the web preview.
// Hearts go up by one the first time you greet someone on a new in-game day,
// and they stop at 5. Nothing in here takes a heart away.
import lastLight from './data/stories/last-light.json' with { type: 'json' }
import rainTinRoof from './data/stories/rain-tin-roof.json' with { type: 'json' }
import spareChair from './data/stories/spare-chair.json' with { type: 'json' }
import socialRules from './data/social-rules.json' with { type: 'json' }
import { memoryLines } from './memory-lines.js'

export const HEART_CAP = 5
export const STORY_AFTER = 3
const STORAGE_KEY = 'larobotica-town-bonds'

const stories = [spareChair, lastLight, rainTinRoof]

export function emptyBonds() {
  return {
    hearts: {},
    times: {},
    lastDay: {},
    greeted: [],
    favours: {},
    callbacksShown: {},
    story: 'idle',
    townDay: 1,
  }
}

export function collectFavours(storyList) {
  const favours = []
  for (const story of storyList) {
    for (const beat of story.beats ?? []) {
      if (beat.kind !== 'favour' || beat.to !== 'player' || !beat.author) continue
      const day = Number(beat.day)
      favours.push({
        id: beat.id,
        storyId: story.id,
        author: beat.author,
        text: beat.text,
        choices: Array.isArray(beat.choices) ? beat.choices : [],
        heartsAt: Math.min(HEART_CAP, Math.max(1, Number.isFinite(day) && day > 0 ? day : 1)),
      })
    }
  }
  return favours
}

export function collectCallbacks(storyList) {
  const callbacks = []
  for (const story of storyList) {
    for (const callback of story.callbacks ?? []) {
      if (!callback.who || !callback.text) continue
      callbacks.push({ who: callback.who, text: callback.text, storyId: story.id, when: callback.when ?? '' })
    }
  }
  return callbacks
}

export function openingScene(storyList, cycle) {
  const story = storyList.find((item) => item.id === cycle?.[0]) ?? storyList[0]
  if (!story) return null
  const beat = story.beats.find((item) => item.kind === 'scene' && item.lines?.length)
    ?? story.beats.find((item) => item.kind === 'observe' && item.lines?.length && !item.private)
  if (!beat) return null
  const steps = []
  for (const text of beat.narration ?? []) steps.push({ kind: 'narration', text })
  for (const line of beat.lines) steps.push({ kind: 'line', speaker: line.speaker, text: line.text })
  return {
    id: beat.id,
    storyId: story.id,
    title: story.title,
    place: beat.place || beat.note || '',
    steps,
  }
}

export const liveTables = {
  favours: collectFavours(stories),
  callbacks: collectCallbacks(stories),
  scene: openingScene(stories, socialRules.storyCycle),
  memories: memoryLines,
  openingStoryId: socialRules.storyCycle[0],
}

function clone(state) {
  return {
    hearts: { ...state.hearts },
    times: { ...state.times },
    lastDay: { ...state.lastDay },
    greeted: state.greeted.slice(),
    favours: { ...state.favours },
    callbacksShown: { ...state.callbacksShown },
    story: state.story,
    townDay: state.townDay || 1,
  }
}

function clampMap(map, cap) {
  const next = {}
  for (const [id, value] of Object.entries(map ?? {})) {
    const count = Math.floor(Number(value))
    if (!Number.isFinite(count) || count <= 0) continue
    next[id] = Math.min(cap, count)
  }
  return next
}

export function loadBonds(storage) {
  const store = storage === undefined ? (typeof localStorage === 'undefined' ? null : localStorage) : storage
  if (!store) return emptyBonds()
  try {
    const raw = store.getItem(STORAGE_KEY)
    if (!raw) return emptyBonds()
    const parsed = JSON.parse(raw)
    const story = parsed.story === 'ready' || parsed.story === 'seen' ? parsed.story : 'idle'
    const favours = {}
    for (const [id, status] of Object.entries(parsed.favours ?? {})) {
      if (status === 'done' || status === 'later') favours[id] = status
    }
    const townDay = Math.floor(Number(parsed.townDay))
    return {
      hearts: clampMap(parsed.hearts, HEART_CAP),
      times: clampMap(parsed.times, 999),
      lastDay: clampMap(parsed.lastDay, 9999),
      greeted: Array.isArray(parsed.greeted) ? parsed.greeted.filter((id) => typeof id === 'string') : [],
      favours,
      callbacksShown: { ...(parsed.callbacksShown ?? {}) },
      story,
      townDay: Number.isFinite(townDay) && townDay > 0 ? townDay : 1,
    }
  } catch {
    return emptyBonds()
  }
}

export function saveBonds(state, storage) {
  const store = storage === undefined ? (typeof localStorage === 'undefined' ? null : localStorage) : storage
  if (!store) return
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // A full or blocked store just means this visit stays in memory.
  }
}

export function isNewTownDay(previousHour, hour) {
  return typeof previousHour === 'number' && hour < previousHour - 1
}

function favourDue(state, id, favours) {
  const hearts = state.hearts[id] || 0
  return favours
    .filter((favour) => favour.author === id && hearts >= favour.heartsAt && state.favours[favour.id] !== 'done')
    .sort((a, b) => a.heartsAt - b.heartsAt || a.id.localeCompare(b.id))[0] ?? null
}

function memoryFor(id, state, tables, gained) {
  const times = state.times[id] || 0
  const hearts = state.hearts[id] || 0
  if (times < 2 && hearts < 2) return null
  if (state.story === 'seen' && !state.callbacksShown[id]) {
    const callback = tables.callbacks.find((item) => item.who === id && item.storyId === tables.openingStoryId)
    if (callback) return { text: callback.text, source: 'callback' }
  }
  const bank = tables.memories[id]
  if (!bank?.length) return null
  const tier = hearts >= 4 ? Math.min(2, bank.length - 1) : hearts >= 2 ? Math.min(1, bank.length - 1) : 0
  // The greeting that earns the heart speaks the new, warmer line.
  if (gained && hearts >= 2) return { text: bank[tier], source: 'memory' }
  const cursor = Math.max(0, times - 2)
  return { text: bank[cursor % (tier + 1)], source: 'memory' }
}

export function greetResident(state, { id, day }, tables = liveTables) {
  const next = clone(state)
  const times = (next.times[id] || 0) + 1
  next.times[id] = times
  let hearts = next.hearts[id] || 0
  const seenDay = next.lastDay[id]
  const dayNumber = Math.floor(Number(day)) || 1
  let gained = false
  if (seenDay !== dayNumber && (seenDay === undefined || dayNumber > seenDay) && hearts < HEART_CAP) {
    hearts += 1
    gained = true
  }
  next.hearts[id] = hearts
  if (seenDay === undefined || dayNumber > seenDay) next.lastDay[id] = dayNumber
  if (!next.greeted.includes(id)) next.greeted.push(id)
  let storyReady = false
  if (next.story === 'idle' && next.greeted.length >= STORY_AFTER) {
    next.story = 'ready'
    storyReady = true
  }
  const memory = memoryFor(id, next, tables, gained)
  if (memory?.source === 'callback') next.callbacksShown[id] = true
  return {
    state: next,
    hearts,
    gained,
    times,
    memory,
    favour: favourDue(next, id, tables.favours),
    storyReady,
    greeted: next.greeted.length,
    story: next.story,
  }
}

export function answerFavour(state, { favourId, choiceIndex }, tables = liveTables) {
  const favour = tables.favours.find((item) => item.id === favourId)
  const choice = favour?.choices?.[choiceIndex]
  if (!favour || !choice) return { state, reply: '', done: false, hearts: state.hearts[favour?.author] || 0 }
  const next = clone(state)
  const deferred = /^later\b/i.test(String(choice.label ?? '').trim())
  next.favours[favourId] = deferred ? 'later' : 'done'
  // Story data may say penalty, including false. Hearts are never reduced.
  const hearts = next.hearts[favour.author] || 0
  return { state: next, reply: choice.reply, done: !deferred, hearts }
}
