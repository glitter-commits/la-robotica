import assert from 'node:assert/strict'
import test from 'node:test'
import lane from './data/lantern-lane.json' with { type: 'json' }
import spareChair from './data/stories/spare-chair.json' with { type: 'json' }
import { memoryLines } from './memory-lines.js'
import {
  HEART_CAP,
  STORY_AFTER,
  answerFavour,
  emptyBonds,
  greetResident,
  isNewTownDay,
  liveTables,
  loadBonds,
  saveBonds,
} from './town-bonds.js'

const residents = lane.homes.map((home) => home.id).filter((id) => id !== 'nova-kandy')

function memoryStorage(seed) {
  const map = new Map(seed)
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  }
}

test('hearts rise once each in-game day and stop at 5', () => {
  let state = emptyBonds()
  let last
  for (let day = 1; day <= HEART_CAP + 2; day += 1) {
    last = greetResident(state, { id: 'dirk', day })
    state = last.state
    const again = greetResident(state, { id: 'dirk', day })
    state = again.state
    assert.equal(again.hearts, last.hearts)
    assert.equal(again.gained, false)
  }
  assert.equal(last.hearts, HEART_CAP)
  assert.equal(state.hearts.dirk, HEART_CAP)
})

test('an earlier day never removes a heart', () => {
  let state = emptyBonds()
  state = greetResident(state, { id: 'dirk', day: 1 }).state
  state = greetResident(state, { id: 'dirk', day: 3 }).state
  const back = greetResident(state, { id: 'dirk', day: 2 })
  assert.equal(back.hearts, 2)
  assert.equal(back.gained, false)
  assert.equal(back.state.lastDay.dirk, 3)
})

test('repeat greetings and new hearts use memory lines', () => {
  let state = emptyBonds()
  const first = greetResident(state, { id: 'dirk', day: 1 })
  assert.equal(first.memory, null)
  assert.equal(first.hearts, 1)
  state = first.state
  const repeat = greetResident(state, { id: 'dirk', day: 1 })
  assert.equal(repeat.memory.text, memoryLines.dirk[0])
  assert.equal(repeat.memory.source, 'memory')
  state = greetResident(repeat.state, { id: 'dirk', day: 2 }).state
  const bonded = greetResident(state, { id: 'dirk', day: 2 })
  assert.equal(bonded.gained, false)
  assert.equal(bonded.hearts, 2)
  assert.ok(memoryLines.dirk.slice(0, 2).includes(bonded.memory.text))
})

test('a new heart at 2 or more speaks the warmer line', () => {
  let state = emptyBonds()
  state = greetResident(state, { id: 'gwenyth', day: 1 }).state
  const second = greetResident(state, { id: 'gwenyth', day: 2 })
  assert.equal(second.gained, true)
  assert.equal(second.hearts, 2)
  assert.equal(second.memory.text, memoryLines.gwenyth[1])
})

test('authored favours unlock at their story-day heart milestone', () => {
  const gemma = liveTables.favours.find((favour) => favour.author === 'gemma')
  const adore = liveTables.favours.find((favour) => favour.author === 'adore-delano')
  assert.equal(gemma.heartsAt, 1)
  assert.equal(adore.heartsAt, 2)
  assert.equal(liveTables.favours.length, 2)

  let state = emptyBonds()
  const first = greetResident(state, { id: 'gemma', day: 1 })
  assert.equal(first.favour.id, gemma.id)
  assert.equal(first.favour.text, gemma.text)
  state = first.state
  const adoreFirst = greetResident(state, { id: 'adore-delano', day: 1 })
  assert.equal(adoreFirst.favour, null)
  const adoreSecond = greetResident(adoreFirst.state, { id: 'adore-delano', day: 2 })
  assert.equal(adoreSecond.favour.id, adore.id)
})

test('finishing or deferring a favour never changes hearts', () => {
  let state = emptyBonds()
  for (let day = 1; day <= 3; day += 1) state = greetResident(state, { id: 'adore-delano', day }).state
  const before = state.hearts['adore-delano']
  const favour = liveTables.favours.find((item) => item.author === 'adore-delano')
  const later = answerFavour(state, { favourId: favour.id, choiceIndex: 1 })
  assert.equal(later.done, false)
  assert.equal(later.hearts, before)
  assert.equal(later.state.hearts['adore-delano'], before)
  assert.equal(later.state.favours[favour.id], 'later')
  const stillOpen = greetResident(later.state, { id: 'adore-delano', day: 3 })
  assert.equal(stillOpen.favour.id, favour.id)

  const done = answerFavour(stillOpen.state, { favourId: favour.id, choiceIndex: 0 })
  assert.equal(done.done, true)
  assert.equal(done.hearts, before)
  assert.equal(done.reply, favour.choices[0].reply)
  const closed = greetResident(done.state, { id: 'adore-delano', day: 4 })
  assert.equal(closed.favour, null)
  assert.equal(closed.hearts, 4)
})

test('a penalty flag cannot reduce hearts', () => {
  const tables = {
    ...liveTables,
    favours: [
      ...liveTables.favours,
      {
        id: 'mean-errand',
        author: 'dirk',
        text: 'Hold this.',
        heartsAt: 1,
        penalty: true,
        choices: [{ label: 'Yes', reply: 'Ta.' }],
      },
    ],
  }
  let state = emptyBonds()
  for (let day = 1; day <= 3; day += 1) state = greetResident(state, { id: 'dirk', day }, tables).state
  const answered = answerFavour(state, { favourId: 'mean-errand', choiceIndex: 0 }, tables)
  assert.equal(answered.hearts, 3)
  assert.equal(answered.state.hearts.dirk, 3)
  assert.equal(answered.done, true)
})

test('the opening story waits for three different residents', () => {
  let state = emptyBonds()
  for (let n = 0; n < 5; n += 1) {
    const again = greetResident(state, { id: 'gemma', day: 1 })
    state = again.state
    assert.equal(again.storyReady, false)
  }
  state = greetResident(state, { id: 'dirk', day: 1 }).state
  const third = greetResident(state, { id: 'kojima', day: 1 })
  assert.equal(third.storyReady, true)
  assert.equal(third.greeted, STORY_AFTER)
  const fourth = greetResident(third.state, { id: 'nyx', day: 1 })
  assert.equal(fourth.storyReady, false)
  assert.equal(fourth.story, 'ready')
})

test('the first story scene is the opening of The Spare Chair', () => {
  const scene = liveTables.scene
  const beat = spareChair.beats.find((item) => item.id === 'spare-chair-d1-04')
  assert.equal(scene.storyId, 'spare-chair')
  assert.equal(scene.title, 'The Spare Chair')
  assert.equal(scene.id, beat.id)
  assert.deepEqual(scene.steps.map((step) => step.text), beat.lines.map((line) => line.text))
  assert.deepEqual(scene.steps.map((step) => step.speaker), beat.lines.map((line) => line.speaker))
})

test('after the story, the resident’s callback plays once', () => {
  let state = emptyBonds()
  state = greetResident(state, { id: 'gemma', day: 1 }).state
  state = greetResident(state, { id: 'dirk', day: 1 }).state
  state = greetResident(state, { id: 'joe-goldberg', day: 1 }).state
  state = { ...state, story: 'seen' }
  const remembered = greetResident(state, { id: 'joe-goldberg', day: 1 })
  const callback = liveTables.callbacks.find((item) => item.who === 'joe-goldberg' && item.storyId === 'spare-chair')
  assert.equal(remembered.memory.source, 'callback')
  assert.equal(remembered.memory.text, callback.text)
  const later = greetResident(remembered.state, { id: 'joe-goldberg', day: 1 })
  assert.equal(later.memory.source, 'memory')
  assert.notEqual(later.memory.text, callback.text)
})

test('every neighbour has a memory line, and the copy keeps the house rules', () => {
  assert.equal(residents.length, 19)
  const banned = [
    new RegExp(['ki', 'mba'].join(''), 'i'),
    /\bbongs?\b/i,
    new RegExp(['cherry', 'blossom'].join(' '), 'i'),
    new RegExp(['hay', 'den'].join(''), 'i'),
  ]
  for (const id of residents) {
    assert.ok(memoryLines[id]?.length >= 2, id)
    for (const line of memoryLines[id]) {
      for (const pattern of banned) assert.equal(pattern.test(line), false, line)
    }
  }
})

test('saved hearts stay capped and never come back smaller than stored', () => {
  const storage = memoryStorage()
  saveBonds({
    ...emptyBonds(),
    hearts: { gemma: 9, dirk: -2, nyx: 4 },
    story: 'nope',
    townDay: 0,
    favours: { 'spare-chair-d1-08': 'done', other: 'punish' },
  }, storage)
  const loaded = loadBonds(storage)
  assert.equal(loaded.hearts.gemma, 5)
  assert.equal(loaded.hearts.dirk, undefined)
  assert.equal(loaded.hearts.nyx, 4)
  assert.equal(loaded.story, 'idle')
  assert.equal(loaded.townDay, 1)
  assert.equal(loaded.favours['spare-chair-d1-08'], 'done')
  assert.equal(loaded.favours.other, undefined)
})

test('midnight rolls the town day and dawn does not', () => {
  assert.equal(isNewTownDay(23.9, 0.1), true)
  assert.equal(isNewTownDay(5.9, 6), false)
  assert.equal(isNewTownDay(null, 8), false)
})
