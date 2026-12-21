import { answerFavour, greetResident, isNewTownDay, loadBonds, liveTables, saveBonds } from './town-bonds.js'

export function createBondSession(storage) {
  let state = loadBonds(storage)
  let lastHour = null
  const persist = () => saveBonds(state, storage)
  return {
    get state() {
      return state
    },
    scene: liveTables.scene,
    watchHour(hour) {
      const previous = lastHour
      lastHour = hour
      if (!isNewTownDay(previous, hour)) return false
      state = { ...state, townDay: (state.townDay || 1) + 1 }
      persist()
      return true
    },
    greet(id) {
      const result = greetResident(state, { id, day: state.townDay || 1 })
      state = result.state
      persist()
      return result
    },
    answer(favourId, choiceIndex) {
      const result = answerFavour(state, { favourId, choiceIndex })
      state = result.state
      persist()
      return result
    },
    finishStory() {
      state = { ...state, story: 'seen' }
      persist()
    },
  }
}
