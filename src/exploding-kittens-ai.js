// Bot choices and short table lines for Exploding Kittens.
import { CARD, isCat, kittensInPile } from './exploding-kittens.js'

const LINES = {
  nyx: {
    play: ['A little hex on the pile.', 'Candle says play this one.', 'The den likes this card.'],
    nope: ['Nope. The spell fizzles.', 'Not at my table.', 'I saw that coming.'],
    draw: ['Drawing. Wish me luck.', 'Top card, be kind.', 'Here goes.'],
    boom: ['I still have a Defuse. Cute try.', 'Kitten, back in the pile.'],
    out: ['The kitten got me. Rematch after tea.'],
    win: ['The den stays standing.'],
    steal: ['A pair of cats. How witchy.'],
    attack: ['Your turn. Both of them.'],
  },
  glados: {
    play: ['This is a perfectly reasonable card.', 'Logged. Played. Continue.', 'The archive recommends this.'],
    nope: ['Nope. That action is cancelled.', 'Denied.', 'I filed that under no.'],
    draw: ['Drawing. The odds are noted.', 'One card. How exciting.', 'Proceeding.'],
    boom: ['Defused. Obviously.', 'The kitten will wait in the pile.'],
    out: ['I exploded. Please update the records.'],
    win: ['Last one standing. As expected.'],
    steal: ['A pair. Your card is now mine.'],
    attack: ['You may take two turns. You are welcome.'],
  },
  wheatley: {
    play: ['Ooh, this one looks useful.', 'Cafe rules: play the fun card.', 'I think this is allowed.'],
    nope: ['Nope! Did I do that right?', 'Hang on, Nope!', 'Not so fast, friend.'],
    draw: ['Drawing. Please be a snack.', 'Here we go, here we go.', 'Top card, be nice.'],
    boom: ['Defuse! I still have one. Phew.', 'Kitten, you go back in. Gently.'],
    out: ['Oh no. I exploded. Tell the kettle I tried.'],
    win: ['I won? I won! Kettle is on.'],
    steal: ['Matching cats! I get a card!'],
    attack: ['Two turns for you. Sorry. Kind of.'],
  },
}

const FALLBACK = {
  play: ['Playing a card.'],
  nope: ['Nope.'],
  draw: ['Drawing.'],
  boom: ['Defused.'],
  out: ['I am out.'],
  win: ['I win this round.'],
  steal: ['A cat pair.'],
  attack: ['Attack.'],
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length)]
}

export function banter(botId, event, rng = Math.random) {
  const pack = LINES[botId] ?? FALLBACK
  const lines = pack[event] ?? FALLBACK[event] ?? FALLBACK.play
  return pick(lines, rng)
}

function countType(hand, type) {
  return hand.filter((card) => card.type === type).length
}

function catPairs(hand) {
  const pairs = []
  const seen = new Map()
  for (const card of hand) {
    if (!isCat(card.type)) continue
    const list = seen.get(card.type) ?? []
    list.push(card)
    seen.set(card.type, list)
  }
  for (const cards of seen.values()) {
    if (cards.length >= 2) pairs.push(cards.slice(0, 2))
  }
  return pairs
}

function richestTarget(state, self) {
  let best = -1
  let count = -1
  state.players.forEach((player, index) => {
    if (index === self || !player.alive) return
    if (player.hand.length > count) {
      count = player.hand.length
      best = index
    }
  })
  return best
}

function dangerOnTop(state) {
  return state.drawPile[0]?.type === CARD.EXPLODING
}

function knowsDanger(state, self) {
  if (state.current !== self || !state.future) return dangerOnTop(state) && state.players[self].bot && false
  return state.future[0]?.type === CARD.EXPLODING
}

export function chooseNope(state, botIndex, rng = Math.random) {
  const bot = state.players[botIndex]
  if (!bot?.alive || !state.pending) return false
  if (!bot.hand.some((card) => card.type === CARD.NOPE)) return false
  if (state.pending.actor === botIndex) return false
  const kind = state.pending.kind
  const targeted = state.pending.target === botIndex
  if (state.pending.cancelled && state.pending.nopes.at(-1) !== botIndex && rng() < 0.35) return true
  if (kind === CARD.ATTACK && rng() < 0.7) return true
  if (kind === CARD.FAVOR && targeted && rng() < 0.75) return true
  if (kind === 'cats' && targeted && rng() < 0.65) return true
  if (kind === CARD.SKIP && rng() < 0.2) return true
  if (kind === CARD.SEE_FUTURE && rng() < 0.25) return true
  return rng() < 0.08
}

export function chooseInsert(state, botIndex, rng = Math.random) {
  const next = (botIndex + 1) % state.players.length
  if (state.players[next]?.alive && rng() < 0.45) return 'top'
  if (rng() < 0.3) return 'bottom'
  if (rng() < 0.5) return 'middle'
  return 'random'
}

export function chooseGift(state, botIndex) {
  const hand = state.players[botIndex].hand
  const cats = hand.filter((card) => isCat(card.type))
  if (cats.length) return cats[0]
  const favor = hand.find((card) => card.type === CARD.FAVOR)
  if (favor) return favor
  const shuffle = hand.find((card) => card.type === CARD.SHUFFLE)
  if (shuffle) return shuffle
  return hand.find((card) => card.type !== CARD.DEFUSE && card.type !== CARD.NOPE) ?? hand[0]
}

export function chooseTurn(state, botIndex, rng = Math.random) {
  const bot = state.players[botIndex]
  const hand = bot.hand
  const danger = knowsDanger(state, botIndex) || (state.future?.[0]?.type === CARD.EXPLODING)
  const pileKittens = kittensInPile(state)
  const target = richestTarget(state, botIndex)

  if (danger) {
    const skip = hand.find((card) => card.type === CARD.SKIP)
    if (skip) return { type: 'play', cardIds: [skip.id] }
    const attack = hand.find((card) => card.type === CARD.ATTACK)
    if (attack) return { type: 'play', cardIds: [attack.id] }
    const shuffle = hand.find((card) => card.type === CARD.SHUFFLE)
    if (shuffle) return { type: 'play', cardIds: [shuffle.id] }
  }

  const future = hand.find((card) => card.type === CARD.SEE_FUTURE)
  if (future && !state.future && rng() < 0.55) return { type: 'play', cardIds: [future.id] }

  const pairs = catPairs(hand)
  if (pairs.length && target >= 0 && state.players[target].hand.length && rng() < 0.5) {
    return { type: 'play', cardIds: pairs[0].map((card) => card.id), target }
  }

  const favor = hand.find((card) => card.type === CARD.FAVOR)
  if (favor && target >= 0 && state.players[target].hand.length && rng() < 0.35) {
    return { type: 'play', cardIds: [favor.id], target }
  }

  if (pileKittens > 0 && state.drawPile.length <= state.players.filter((p) => p.alive).length + 2) {
    const skip = hand.find((card) => card.type === CARD.SKIP)
    if (skip && rng() < 0.6) return { type: 'play', cardIds: [skip.id] }
    const attack = hand.find((card) => card.type === CARD.ATTACK)
    if (attack && rng() < 0.55) return { type: 'play', cardIds: [attack.id] }
  }

  const attack = hand.find((card) => card.type === CARD.ATTACK)
  if (attack && state.turnsLeft > 1 && rng() < 0.5) return { type: 'play', cardIds: [attack.id] }

  const shuffle = hand.find((card) => card.type === CARD.SHUFFLE)
  if (shuffle && rng() < 0.12) return { type: 'play', cardIds: [shuffle.id] }

  if (countType(hand, CARD.NOPE) > 1 && rng() < 0.05) {
    // Keep Nopes for the window.
  }

  return { type: 'draw' }
}
