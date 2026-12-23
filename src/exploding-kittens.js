// Exploding Kittens rules engine. Pure state in, pure state out: the table UI
// and the unit tests share this file. Top of the draw pile is index 0.

export const CARD = {
  EXPLODING: 'exploding',
  DEFUSE: 'defuse',
  SKIP: 'skip',
  ATTACK: 'attack',
  SEE_FUTURE: 'see-future',
  SHUFFLE: 'shuffle',
  NOPE: 'nope',
  FAVOR: 'favor',
  CAT_TACO: 'cat-taco',
  CAT_HAIRY: 'cat-hairy',
  CAT_MELON: 'cat-melon',
  CAT_RAINBOW: 'cat-rainbow',
  CAT_BEARD: 'cat-beard',
}

export const CAT_TYPES = [
  CARD.CAT_TACO,
  CARD.CAT_HAIRY,
  CARD.CAT_MELON,
  CARD.CAT_RAINBOW,
  CARD.CAT_BEARD,
]

export const CARD_INFO = {
  [CARD.EXPLODING]: { name: 'Exploding Kitten', short: 'Boom', hint: 'Draw this and you explode, unless you Defuse.' },
  [CARD.DEFUSE]: { name: 'Defuse', short: 'Defuse', hint: 'Save yourself, then hide the kitten back in the pile.' },
  [CARD.SKIP]: { name: 'Skip', short: 'Skip', hint: 'End this turn without drawing.' },
  [CARD.ATTACK]: { name: 'Attack', short: 'Attack', hint: 'End your turn. The next player takes two turns.' },
  [CARD.SEE_FUTURE]: { name: 'See the Future', short: 'Future', hint: 'Peek at the top three cards.' },
  [CARD.SHUFFLE]: { name: 'Shuffle', short: 'Shuffle', hint: 'Shuffle the draw pile.' },
  [CARD.NOPE]: { name: 'Nope', short: 'Nope', hint: 'Cancel an action. A second Nope brings it back.' },
  [CARD.FAVOR]: { name: 'Favor', short: 'Favor', hint: 'A chosen player must hand you a card.' },
  [CARD.CAT_TACO]: { name: 'Tacocat', short: 'Taco', hint: 'Pair with another Tacocat to steal a random card.' },
  [CARD.CAT_HAIRY]: { name: 'Hairy Potato Cat', short: 'Potato', hint: 'Pair with another Potato Cat to steal a random card.' },
  [CARD.CAT_MELON]: { name: 'Cattermelon', short: 'Melon', hint: 'Pair with another Cattermelon to steal a random card.' },
  [CARD.CAT_RAINBOW]: { name: 'Rainbow-Ralphing Cat', short: 'Rainbow', hint: 'Pair with another Rainbow Cat to steal a random card.' },
  [CARD.CAT_BEARD]: { name: 'Beard Cat', short: 'Beard', hint: 'Pair with another Beard Cat to steal a random card.' },
}

export const INSERT_DEPTHS = ['top', 'second', 'third', 'middle', 'bottom', 'random']

const ACTION_TYPES = new Set([
  CARD.SKIP,
  CARD.ATTACK,
  CARD.SEE_FUTURE,
  CARD.SHUFFLE,
  CARD.FAVOR,
  CARD.NOPE,
])

export function isCat(type) {
  return CAT_TYPES.includes(type)
}

export function isAction(type) {
  return ACTION_TYPES.has(type) || isCat(type)
}

export function createRng(seed = 1) {
  let t = seed >>> 0
  return function rng() {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle(list, rng = Math.random) {
  const cards = list.slice()
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

function makeCards(type, count, start) {
  return Array.from({ length: count }, (_, i) => ({ id: `${type}-${start + i}`, type }))
}

export function buildBoxDeck() {
  const cards = []
  let n = 0
  const add = (type, count) => {
    cards.push(...makeCards(type, count, n))
    n += count
  }
  add(CARD.EXPLODING, 4)
  add(CARD.DEFUSE, 6)
  add(CARD.ATTACK, 4)
  add(CARD.SKIP, 4)
  add(CARD.FAVOR, 4)
  add(CARD.SHUFFLE, 4)
  add(CARD.SEE_FUTURE, 5)
  add(CARD.NOPE, 5)
  for (const type of CAT_TYPES) add(type, 4)
  return cards
}

function cloneCard(card) {
  return { id: card.id, type: card.type }
}

function clonePlayer(player) {
  return {
    id: player.id,
    name: player.name,
    bot: Boolean(player.bot),
    alive: player.alive !== false,
    hand: (player.hand ?? []).map(cloneCard),
  }
}

export function cloneState(state) {
  return {
    ...state,
    players: state.players.map(clonePlayer),
    drawPile: state.drawPile.map(cloneCard),
    discard: state.discard.map(cloneCard),
    pending: state.pending
      ? {
          ...state.pending,
          cards: state.pending.cards.map(cloneCard),
          nopes: state.pending.nopes.slice(),
        }
      : null,
    future: state.future ? state.future.map(cloneCard) : null,
    drawnKitten: state.drawnKitten ? cloneCard(state.drawnKitten) : null,
    log: state.log.slice(),
    rng: state.rng,
  }
}

function livingIndexes(state) {
  return state.players.map((player, index) => (player.alive ? index : -1)).filter((index) => index >= 0)
}

export function livingPlayers(state) {
  return state.players.filter((player) => player.alive)
}

export function kittensInPile(state) {
  return state.drawPile.filter((card) => card.type === CARD.EXPLODING).length
}

export function nextAlive(state, from) {
  const count = state.players.length
  for (let step = 1; step <= count; step += 1) {
    const index = (from + step) % count
    if (state.players[index].alive) return index
  }
  return from
}

function note(state, text) {
  state.log.push(text)
  if (state.log.length > 40) state.log.shift()
}

function takeFromHand(player, cardIds) {
  const taken = []
  for (const id of cardIds) {
    const index = player.hand.findIndex((card) => card.id === id)
    if (index < 0) return null
    taken.push(player.hand.splice(index, 1)[0])
  }
  return taken
}

function findCard(player, cardId) {
  return player.hand.find((card) => card.id === cardId) ?? null
}

export function insertIndex(depth, pileLength, rng = Math.random) {
  const n = Math.max(0, pileLength)
  switch (depth) {
    case 'top':
      return 0
    case 'second':
      return Math.min(1, n)
    case 'third':
      return Math.min(2, n)
    case 'middle':
      return Math.floor(n / 2)
    case 'bottom':
      return n
    case 'random':
      return Math.floor(rng() * (n + 1))
    default: {
      if (typeof depth === 'number' && Number.isFinite(depth)) {
        return Math.max(0, Math.min(n, Math.floor(depth)))
      }
      return n
    }
  }
}

function checkWinner(state) {
  const alive = livingPlayers(state)
  if (alive.length <= 1) {
    state.phase = 'over'
    state.winner = alive[0]?.id ?? null
    state.pending = null
    note(state, alive[0] ? `${alive[0].name} is the last one standing.` : 'Nobody is left.')
    return true
  }
  return false
}

function beginTurn(state, index, turns) {
  state.current = index
  state.turnsLeft = Math.max(1, turns)
  state.phase = 'play'
  state.pending = null
  state.future = null
  state.drawnKitten = null
  state.favorFrom = null
}

function advanceAfterTurn(state) {
  if (checkWinner(state)) return
  if (state.turnsLeft > 1 && state.players[state.current].alive) {
    state.turnsLeft -= 1
    state.phase = 'play'
    state.future = null
    note(state, `${state.players[state.current].name} still has ${state.turnsLeft} turn${state.turnsLeft === 1 ? '' : 's'} to take.`)
    return
  }
  const next = nextAlive(state, state.current)
  beginTurn(state, next, 1)
}

export function createGame({ players, rng = Math.random, seed } = {}) {
  const random = seed != null ? createRng(seed) : rng
  const seats = (players ?? []).map((player) => ({
    id: player.id,
    name: player.name,
    bot: Boolean(player.bot),
    alive: true,
    hand: [],
  }))
  if (seats.length < 2 || seats.length > 5) {
    throw new Error('Exploding Kittens needs 2 to 5 players.')
  }

  const box = buildBoxDeck()
  const exploding = box.filter((card) => card.type === CARD.EXPLODING)
  const defuses = box.filter((card) => card.type === CARD.DEFUSE)
  let rest = shuffle(
    box.filter((card) => card.type !== CARD.EXPLODING && card.type !== CARD.DEFUSE),
    random,
  )

  for (const player of seats) {
    player.hand = rest.splice(0, 4)
    player.hand.push(defuses.shift())
  }

  const kittensIn = exploding.slice(0, seats.length - 1)
  const drawPile = shuffle([...rest, ...kittensIn, ...defuses], random)

  const state = {
    players: seats,
    drawPile,
    discard: [],
    current: 0,
    turnsLeft: 1,
    phase: 'play',
    pending: null,
    future: null,
    drawnKitten: null,
    favorFrom: null,
    winner: null,
    log: [],
    rng: random,
    unusedKittens: exploding.length - kittensIn.length,
  }
  note(state, 'Cards are dealt. Each player holds a Defuse.')
  return state
}

export function createRiggedGame({ players, drawPile, discard = [], current = 0, turnsLeft = 1, rng = Math.random }) {
  const state = {
    players: players.map(clonePlayer),
    drawPile: drawPile.map(cloneCard),
    discard: discard.map(cloneCard),
    current,
    turnsLeft,
    phase: 'play',
    pending: null,
    future: null,
    drawnKitten: null,
    favorFrom: null,
    winner: null,
    log: [],
    rng,
    unusedKittens: 0,
  }
  return state
}

function openNope(state, pending) {
  state.pending = { ...pending, nopes: [], cancelled: false }
  state.phase = 'nope'
}

export function playCards(state, playerIndex, cardIds, extra = {}) {
  const next = cloneState(state)
  if (next.phase !== 'play') return { ok: false, error: 'Wait for the table.', state }
  if (playerIndex !== next.current) return { ok: false, error: 'It is not your turn.', state }
  const player = next.players[playerIndex]
  if (!player?.alive) return { ok: false, error: 'You are out.', state }

  const ids = Array.isArray(cardIds) ? cardIds : [cardIds]
  const cards = ids.map((id) => findCard(player, id))
  if (cards.some((card) => !card)) return { ok: false, error: 'That card is not in your hand.', state }

  if (cards.length === 2) {
    if (!isCat(cards[0].type) || cards[0].type !== cards[1].type) {
      return { ok: false, error: 'A steal needs two matching cat cards.', state }
    }
    const target = extra.target
    if (target == null || target === playerIndex || !next.players[target]?.alive) {
      return { ok: false, error: 'Pick someone to steal from.', state }
    }
    if (next.players[target].hand.length === 0) {
      return { ok: false, error: 'They have no cards left.', state }
    }
    takeFromHand(player, ids)
    next.discard.push(...cards)
    openNope(next, { kind: 'cats', actor: playerIndex, cards, target })
    note(next, `${player.name} slaps down a cat pair.`)
    return { ok: true, state: next }
  }

  if (cards.length !== 1) return { ok: false, error: 'Play one card, or a matching cat pair.', state }
  const card = cards[0]
  if (card.type === CARD.DEFUSE || card.type === CARD.EXPLODING) {
    return { ok: false, error: 'That card waits for a draw.', state }
  }
  if (card.type === CARD.NOPE) {
    return { ok: false, error: 'Nope is for the response window.', state }
  }
  if (isCat(card.type)) {
    return { ok: false, error: 'Cat cards only work as a matching pair.', state }
  }

  if (card.type === CARD.FAVOR) {
    const target = extra.target
    if (target == null || target === playerIndex || !next.players[target]?.alive) {
      return { ok: false, error: 'Pick someone to ask.', state }
    }
    if (next.players[target].hand.length === 0) {
      return { ok: false, error: 'They have no cards left.', state }
    }
  }

  takeFromHand(player, ids)
  next.discard.push(card)
  openNope(next, { kind: card.type, actor: playerIndex, cards: [card], target: extra.target ?? null })
  note(next, `${player.name} plays ${CARD_INFO[card.type].name}.`)
  return { ok: true, state: next }
}

export function playNope(state, playerIndex) {
  const next = cloneState(state)
  if (next.phase !== 'nope' || !next.pending) return { ok: false, error: 'Nothing to Nope.', state }
  const player = next.players[playerIndex]
  if (!player?.alive) return { ok: false, error: 'You are out.', state }
  const nope = player.hand.find((card) => card.type === CARD.NOPE)
  if (!nope) return { ok: false, error: 'No Nope in hand.', state }
  takeFromHand(player, [nope.id])
  next.discard.push(nope)
  next.pending.nopes.push(playerIndex)
  next.pending.cancelled = next.pending.nopes.length % 2 === 1
  note(next, `${player.name} says Nope.`)
  return { ok: true, state: next }
}

function stealRandom(state, fromIndex) {
  const hand = state.players[fromIndex].hand
  if (!hand.length) return null
  const index = Math.floor(state.rng() * hand.length)
  return hand.splice(index, 1)[0]
}

function resolvePending(state) {
  const pending = state.pending
  state.pending = null
  if (!pending) {
    state.phase = 'play'
    return
  }
  const actor = state.players[pending.actor]
  if (pending.cancelled) {
    note(state, `${CARD_INFO[pending.cards[0].type]?.name ?? 'That play'} was Noped.`)
    state.phase = 'play'
    return
  }

  switch (pending.kind) {
    case CARD.SKIP:
      note(state, `${actor.name} skips the draw.`)
      advanceAfterTurn(state)
      return
    case CARD.ATTACK: {
      const owed = state.turnsLeft
      const nextTurns = owed <= 1 ? 2 : owed + 2
      const victim = nextAlive(state, pending.actor)
      note(state, `${actor.name} attacks. ${state.players[victim].name} must take ${nextTurns} turns.`)
      beginTurn(state, victim, nextTurns)
      return
    }
    case CARD.SEE_FUTURE:
      state.future = state.drawPile.slice(0, 3).map(cloneCard)
      state.phase = 'play'
      note(state, `${actor.name} sees the future.`)
      return
    case CARD.SHUFFLE:
      state.drawPile = shuffle(state.drawPile, state.rng)
      state.future = null
      state.phase = 'play'
      note(state, `${actor.name} shuffles the pile.`)
      return
    case CARD.FAVOR: {
      const target = pending.target
      if (state.players[target].bot) {
        const gift = pickGift(state.players[target])
        if (gift) {
          takeFromHand(state.players[target], [gift.id])
          actor.hand.push(gift)
          note(state, `${state.players[target].name} hands a card to ${actor.name}.`)
        }
        state.phase = 'play'
        return
      }
      state.favorFrom = target
      state.phase = 'favor-give'
      note(state, `${actor.name} asks ${state.players[target].name} for a favour.`)
      return
    }
    case 'cats': {
      const stolen = stealRandom(state, pending.target)
      if (stolen) {
        actor.hand.push(stolen)
        note(state, `${actor.name} steals a card from ${state.players[pending.target].name}.`)
      }
      state.phase = 'play'
      return
    }
    default: {
      const never = pending.kind
      throw new Error(`Unknown action ${never}`)
    }
  }
}

export function closeNopeWindow(state) {
  const next = cloneState(state)
  if (next.phase !== 'nope') return { ok: false, error: 'No response window.', state }
  resolvePending(next)
  return { ok: true, state: next }
}

function pickGift(player) {
  const rank = (card) => {
    if (card.type === CARD.DEFUSE) return 90
    if (card.type === CARD.NOPE) return 80
    if (card.type === CARD.ATTACK || card.type === CARD.SKIP) return 70
    if (card.type === CARD.SEE_FUTURE) return 50
    if (card.type === CARD.SHUFFLE) return 40
    if (card.type === CARD.FAVOR) return 30
    if (isCat(card.type)) return 10
    return 20
  }
  return player.hand.slice().sort((a, b) => rank(a) - rank(b))[0] ?? null
}

export function giveFavor(state, playerIndex, cardId) {
  const next = cloneState(state)
  if (next.phase !== 'favor-give' || next.favorFrom !== playerIndex) {
    return { ok: false, error: 'Nobody is waiting on that favour.', state }
  }
  const giver = next.players[playerIndex]
  const card = findCard(giver, cardId)
  if (!card) return { ok: false, error: 'Pick a card from your hand.', state }
  takeFromHand(giver, [cardId])
  next.players[next.current].hand.push(card)
  note(next, `${giver.name} hands a card over.`)
  next.favorFrom = null
  next.phase = 'play'
  return { ok: true, state: next }
}

export function drawCard(state, playerIndex) {
  const next = cloneState(state)
  if (next.phase !== 'play') return { ok: false, error: 'You cannot draw right now.', state }
  if (playerIndex !== next.current) return { ok: false, error: 'It is not your turn.', state }
  const player = next.players[playerIndex]
  if (!next.drawPile.length) {
    advanceAfterTurn(next)
    return { ok: true, state: next, drawn: null }
  }
  const drawn = next.drawPile.shift()
  next.future = null
  if (drawn.type !== CARD.EXPLODING) {
    player.hand.push(drawn)
    note(next, `${player.name} draws a card.`)
    advanceAfterTurn(next)
    return { ok: true, state: next, drawn }
  }

  next.drawnKitten = drawn
  const defuse = player.hand.find((card) => card.type === CARD.DEFUSE)
  if (!defuse) {
    player.alive = false
    next.discard.push(drawn)
    next.discard.push(...player.hand)
    player.hand = []
    next.drawnKitten = null
    note(next, `${player.name} drew an Exploding Kitten and is out.`)
    if (!checkWinner(next)) {
      const following = nextAlive(next, playerIndex)
      beginTurn(next, following, 1)
    }
    return { ok: true, state: next, drawn, exploded: true }
  }

  takeFromHand(player, [defuse.id])
  next.discard.push(defuse)
  next.phase = 'defuse'
  note(next, `${player.name} defuses the kitten.`)
  return { ok: true, state: next, drawn, defused: true }
}

export function defuseInsert(state, playerIndex, depth) {
  const next = cloneState(state)
  if (next.phase !== 'defuse' || playerIndex !== next.current || !next.drawnKitten) {
    return { ok: false, error: 'No kitten to hide.', state }
  }
  const index = insertIndex(depth, next.drawPile.length, next.rng)
  next.drawPile.splice(index, 0, next.drawnKitten)
  note(next, `${next.players[playerIndex].name} hides the kitten in the pile.`)
  next.drawnKitten = null
  advanceAfterTurn(next)
  return { ok: true, state: next, index }
}

export function publicView(state, viewerIndex) {
  return {
    phase: state.phase,
    current: state.current,
    turnsLeft: state.turnsLeft,
    winner: state.winner,
    drawCount: state.drawPile.length,
    kittens: kittensInPile(state),
    discardTop: state.discard.at(-1) ?? null,
    discardCount: state.discard.length,
    future: state.current === viewerIndex ? state.future : null,
    pending: state.pending
      ? {
          kind: state.pending.kind,
          actor: state.pending.actor,
          target: state.pending.target,
          cancelled: state.pending.cancelled,
          nopes: state.pending.nopes.length,
          card: state.pending.cards[0],
        }
      : null,
    players: state.players.map((player, index) => ({
      id: player.id,
      name: player.name,
      bot: player.bot,
      alive: player.alive,
      handCount: player.hand.length,
      hand: index === viewerIndex ? player.hand.map(cloneCard) : null,
    })),
    log: state.log.slice(),
  }
}
