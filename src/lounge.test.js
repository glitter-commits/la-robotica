import test from 'node:test'
import assert from 'node:assert/strict'
import { createLounge } from './lounge.js'
import { createGame } from './exploding-kittens.js'

const setup = () => createLounge(['nyx', 'glados', 'wheatley', 'dirk', 'gwenyth', 'bon-scott']
  .map(id => ({ id, name: id })))

test('every crew member circulates, cools off and stays within bounds', () => {
  const room = setup()
  const seen = room.crew.map(() => new Set())
  for (let i = 0; i < 240; i++) {
    room.tick()
    room.crew.forEach((p, index) => {
      seen[index].add(p.station)
      assert.ok(p.chaos >= 0 && p.chaos <= 100)
    })
  }
  assert.ok(seen.every(stops => stops.size === 4))
  assert.equal(room.news.length, 3)
})

test('each action changes three residents over successive beats', () => {
  for (const action of ['props', 'track', 'banter']) {
    const room = setup()
    const before = room.crew.map(p => p.chaos)
    room.trigger(action, room.crew[0])
    for (let i = 1; i <= 3; i++) {
      assert.equal(room.crew.filter((p, j) => p.chaos !== before[j]).length, i)
      room.tick()
    }
    if (action === 'props') assert.equal(room.props[0], 'Snack cart')
    if (action === 'track') assert.equal(room.track, 0)
  }
})

test('energy changes the reply and the guest list', () => {
  const room = setup()
  const [host, friend] = room.crew
  room.trigger('banter', host)
  assert.match(room.news[0], /cookie/)
  host.chaos = friend.chaos = 99
  room.trigger('banter', host)
  assert.match(room.news[0], /sing/)
  assert.equal(room.guests(host)[1].id, friend.id)
})

test('real game seats stay pinned until victory or early close, then resume', () => {
  const room = setup()
  const host = room.crew[3]
  room.trigger('track', host)
  const game = createGame({ players: [{ id: 'nova-kandy', name: 'Nova', bot: false }, ...room.guests(host)], seed: 19 })
  room.seat(game.players)
  for (let i = 0; i < 30; i++) room.tick()
  assert.equal(room.crew.filter(p => p.seated && p.station === 0).length, 3)
  room.release(host.id)
  room.release()
  assert.equal(host.mood, 'Triumphant')
  room.tick()
  assert.match(room.news[0], /kettle/)
  room.seat(game.players.slice(0, 3))
  room.release()
  assert.ok(room.crew.every(p => !p.seated))
  assert.equal(host.mood, 'Relaxed')
})
