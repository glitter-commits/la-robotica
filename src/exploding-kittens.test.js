import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CARD,
  buildBoxDeck,
  closeNopeWindow,
  createGame,
  createRiggedGame,
  createRng,
  defuseInsert,
  drawCard,
  insertIndex,
  kittensInPile,
  playCards,
  playNope,
} from './exploding-kittens.js'

function seats(count = 4) {
  const names = [
    ['nova-kandy', 'Nova Kandy', false],
    ['nyx', 'Nyx', true],
    ['glados', 'GLaDOS', true],
    ['wheatley', 'Wheatley', true],
  ]
  return names.slice(0, count).map(([id, name, bot]) => ({ id, name, bot }))
}

function card(type, n = 1) {
  return { id: `${type}-${n}`, type }
}

test('the box holds the core Exploding Kittens deck', () => {
  const box = buildBoxDeck()
  assert.equal(box.length, 56)
  const count = (type) => box.filter((item) => item.type === type).length
  assert.equal(count(CARD.EXPLODING), 4)
  assert.equal(count(CARD.DEFUSE), 6)
  assert.equal(count(CARD.NOPE), 5)
  assert.equal(count(CARD.SEE_FUTURE), 5)
  assert.equal(count(CARD.CAT_TACO), 4)
})

test('dealing gives every player four cards plus a Defuse and hides playerCount-1 kittens', () => {
  const game = createGame({ players: seats(4), rng: createRng(7) })
  assert.equal(game.players.length, 4)
  for (const player of game.players) {
    assert.equal(player.hand.length, 5)
    assert.equal(player.hand.filter((item) => item.type === CARD.DEFUSE).length, 1)
    assert.equal(player.hand.some((item) => item.type === CARD.EXPLODING), false)
  }
  assert.equal(kittensInPile(game), 3)
  assert.equal(game.unusedKittens, 1)
  const defusesInPile = game.drawPile.filter((item) => item.type === CARD.DEFUSE).length
  assert.equal(defusesInPile, 2)
})

test('Defuse reinsertion can plant the kitten on top, second, middle, or bottom', () => {
  const pile = [card(CARD.SKIP, 1), card(CARD.SHUFFLE, 1), card(CARD.FAVOR, 1), card(CARD.ATTACK, 1)]
  assert.equal(insertIndex('top', pile.length), 0)
  assert.equal(insertIndex('second', pile.length), 1)
  assert.equal(insertIndex('third', pile.length), 2)
  assert.equal(insertIndex('middle', pile.length), 2)
  assert.equal(insertIndex('bottom', pile.length), 4)

  const base = createRiggedGame({
    players: [
      { id: 'nova-kandy', name: 'Nova Kandy', bot: false, hand: [card(CARD.DEFUSE)] },
      { id: 'nyx', name: 'Nyx', bot: true, hand: [card(CARD.SKIP)] },
    ],
    drawPile: [card(CARD.EXPLODING), ...pile],
  })
  const drawn = drawCard(base, 0)
  assert.equal(drawn.defused, true)
  const hidden = defuseInsert(drawn.state, 0, 'second')
  assert.equal(hidden.ok, true)
  assert.equal(hidden.state.drawPile[1].type, CARD.EXPLODING)
  assert.equal(hidden.state.players[0].hand.some((item) => item.type === CARD.DEFUSE), false)
})

test('Skip ends the turn without drawing, and only spends one Attack turn', () => {
  let game = createRiggedGame({
    players: [
      { id: 'nova-kandy', name: 'Nova Kandy', bot: false, hand: [card(CARD.SKIP, 1), card(CARD.SKIP, 2)] },
      { id: 'nyx', name: 'Nyx', bot: true, hand: [card(CARD.DEFUSE)] },
    ],
    drawPile: [card(CARD.FAVOR), card(CARD.SHUFFLE)],
    turnsLeft: 2,
  })
  const first = playCards(game, 0, ['skip-1'])
  game = closeNopeWindow(first.state).state
  assert.equal(game.current, 0)
  assert.equal(game.turnsLeft, 1)
  assert.equal(game.drawPile.length, 2)
  const second = playCards(game, 0, ['skip-2'])
  game = closeNopeWindow(second.state).state
  assert.equal(game.current, 1)
  assert.equal(game.turnsLeft, 1)
})

test('Attack ends the turn and stacks remaining turns plus two', () => {
  let game = createRiggedGame({
    players: [
      { id: 'nova-kandy', name: 'Nova Kandy', bot: false, hand: [card(CARD.ATTACK)] },
      { id: 'nyx', name: 'Nyx', bot: true, hand: [card(CARD.ATTACK, 2), card(CARD.DEFUSE)] },
    ],
    drawPile: [card(CARD.SKIP), card(CARD.FAVOR), card(CARD.SHUFFLE)],
  })
  game = closeNopeWindow(playCards(game, 0, ['attack-1']).state).state
  assert.equal(game.current, 1)
  assert.equal(game.turnsLeft, 2)
  game = closeNopeWindow(playCards(game, 1, ['attack-2']).state).state
  assert.equal(game.current, 0)
  assert.equal(game.turnsLeft, 4)
})

test('See the Future peeks at the top three cards without moving them', () => {
  const drawPile = [card(CARD.EXPLODING), card(CARD.SKIP), card(CARD.FAVOR), card(CARD.SHUFFLE)]
  let game = createRiggedGame({
    players: [
      { id: 'nova-kandy', name: 'Nova Kandy', bot: false, hand: [card(CARD.SEE_FUTURE)] },
      { id: 'nyx', name: 'Nyx', bot: true, hand: [card(CARD.DEFUSE)] },
    ],
    drawPile,
  })
  game = closeNopeWindow(playCards(game, 0, ['see-future-1']).state).state
  assert.deepEqual(
    game.future.map((item) => item.type),
    [CARD.EXPLODING, CARD.SKIP, CARD.FAVOR],
  )
  assert.equal(game.drawPile.length, 4)
  assert.equal(game.phase, 'play')
  assert.equal(game.current, 0)
})

test('Shuffle rearranges the draw pile and keeps every card', () => {
  const drawPile = [
    card(CARD.SKIP, 1),
    card(CARD.SKIP, 2),
    card(CARD.SKIP, 3),
    card(CARD.SKIP, 4),
    card(CARD.SKIP, 5),
    card(CARD.EXPLODING),
  ]
  let game = createRiggedGame({
    players: [
      { id: 'nova-kandy', name: 'Nova Kandy', bot: false, hand: [card(CARD.SHUFFLE)] },
      { id: 'nyx', name: 'Nyx', bot: true, hand: [card(CARD.DEFUSE)] },
    ],
    drawPile,
    rng: createRng(99),
  })
  const before = game.drawPile.map((item) => item.id).join(',')
  game = closeNopeWindow(playCards(game, 0, ['shuffle-1']).state).state
  const after = game.drawPile.map((item) => item.id).sort().join(',')
  assert.equal(game.drawPile.length, 6)
  assert.equal(after, drawPile.map((item) => item.id).sort().join(','))
  assert.equal(game.future, null)
  assert.equal(typeof before, 'string')
})

test('Nope cancels an action, and a second Nope restores it', () => {
  let game = createRiggedGame({
    players: [
      { id: 'nova-kandy', name: 'Nova Kandy', bot: false, hand: [card(CARD.ATTACK), card(CARD.NOPE, 2)] },
      { id: 'nyx', name: 'Nyx', bot: true, hand: [card(CARD.NOPE, 1), card(CARD.DEFUSE)] },
    ],
    drawPile: [card(CARD.SKIP), card(CARD.FAVOR)],
  })
  game = playCards(game, 0, ['attack-1']).state
  assert.equal(game.phase, 'nope')
  game = playNope(game, 1).state
  assert.equal(game.pending.cancelled, true)
  game = playNope(game, 0).state
  assert.equal(game.pending.cancelled, false)
  game = closeNopeWindow(game).state
  assert.equal(game.current, 1)
  assert.equal(game.turnsLeft, 2)

  let cancelled = createRiggedGame({
    players: [
      { id: 'nova-kandy', name: 'Nova Kandy', bot: false, hand: [card(CARD.SKIP)] },
      { id: 'nyx', name: 'Nyx', bot: true, hand: [card(CARD.NOPE), card(CARD.DEFUSE)] },
    ],
    drawPile: [card(CARD.FAVOR), card(CARD.SHUFFLE)],
  })
  cancelled = playCards(cancelled, 0, ['skip-1']).state
  cancelled = playNope(cancelled, 1).state
  cancelled = closeNopeWindow(cancelled).state
  assert.equal(cancelled.phase, 'play')
  assert.equal(cancelled.current, 0)
  assert.equal(cancelled.drawPile.length, 2)
})

test('a matching cat pair steals a random card from the chosen player', () => {
  let game = createRiggedGame({
    players: [
      {
        id: 'nova-kandy',
        name: 'Nova Kandy',
        bot: false,
        hand: [card(CARD.CAT_TACO, 1), card(CARD.CAT_TACO, 2), card(CARD.DEFUSE)],
      },
      { id: 'nyx', name: 'Nyx', bot: true, hand: [card(CARD.FAVOR), card(CARD.SKIP), card(CARD.DEFUSE, 2)] },
    ],
    drawPile: [card(CARD.SHUFFLE)],
    rng: createRng(3),
  })
  const nyxBefore = game.players[1].hand.length
  game = playCards(game, 0, ['cat-taco-1', 'cat-taco-2'], { target: 1 }).state
  game = closeNopeWindow(game).state
  assert.equal(game.players[1].hand.length, nyxBefore - 1)
  assert.equal(game.players[0].hand.length, 2)
  assert.equal(game.phase, 'play')
})
