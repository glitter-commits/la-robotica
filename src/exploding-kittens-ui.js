// Tabletop overlay for Exploding Kittens. Opens from the town dock; the 3D
// plaza keeps running underneath.
import { portraitSrc } from './residents.js'
import {
  CARD,
  CARD_INFO,
  INSERT_DEPTHS,
  closeNopeWindow,
  createGame,
  createRiggedGame,
  defuseInsert,
  drawCard,
  giveFavor,
  isCat,
  kittensInPile,
  playCards,
  playNope,
} from './exploding-kittens.js'
import { banter, chooseGift, chooseInsert, chooseNope, chooseTurn } from './exploding-kittens-ai.js'

const STREAK_KEY = 'larobotica-kittens-streak'
const NOPE_MS = 2400
const BOT_MS = 900
const HUMAN = 0

const BOT_SEATS = [
  { id: 'nyx', name: 'Nyx', bot: true },
  { id: 'glados', name: 'GLaDOS', bot: true },
  { id: 'wheatley', name: 'Wheatley', bot: true },
]

function loadStreak() {
  try {
    const raw = JSON.parse(localStorage.getItem(STREAK_KEY) || '{}')
    return { current: Number(raw.current) || 0, best: Number(raw.best) || 0 }
  } catch {
    return { current: 0, best: 0 }
  }
}

function saveStreak(streak) {
  localStorage.setItem(STREAK_KEY, JSON.stringify(streak))
}

function cardLabel(card) {
  return CARD_INFO[card.type]?.name ?? card.type
}

function face(id, name) {
  const src = portraitSrc(id)
  if (src) return `<img src="${src}" alt="" />`
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
  return `<span class="ek-mono">${initials}</span>`
}

function demoPlayers() {
  return [
    { id: 'nova-kandy', name: 'Nova Kandy', bot: false, alive: true, hand: [] },
    { id: 'nyx', name: 'Nyx', bot: true, alive: true, hand: [] },
    { id: 'glados', name: 'GLaDOS', bot: true, alive: true, hand: [] },
    { id: 'wheatley', name: 'Wheatley', bot: true, alive: true, hand: [] },
  ]
}

function riggedTable(kind) {
  const players = demoPlayers()
  players[0].hand = [
    { id: 'see-future-1', type: CARD.SEE_FUTURE },
    { id: 'defuse-1', type: CARD.DEFUSE },
    { id: 'skip-1', type: CARD.SKIP },
    { id: 'cat-taco-1', type: CARD.CAT_TACO },
    { id: 'cat-taco-2', type: CARD.CAT_TACO },
    { id: 'nope-1', type: CARD.NOPE },
    { id: 'attack-1', type: CARD.ATTACK },
  ]
  players[1].hand = [
    { id: 'favor-n', type: CARD.FAVOR },
    { id: 'defuse-n', type: CARD.DEFUSE },
    { id: 'cat-hairy-n', type: CARD.CAT_HAIRY },
  ]
  players[2].hand = [
    { id: 'shuffle-g', type: CARD.SHUFFLE },
    { id: 'defuse-g', type: CARD.DEFUSE },
    { id: 'nope-g', type: CARD.NOPE },
  ]
  players[3].hand = [
    { id: 'skip-w', type: CARD.SKIP },
    { id: 'defuse-w', type: CARD.DEFUSE },
  ]
  const drawPile = [
    { id: 'see-a', type: CARD.SEE_FUTURE },
    { id: 'boom-1', type: CARD.EXPLODING },
    { id: 'shuffle-a', type: CARD.SHUFFLE },
    { id: 'skip-a', type: CARD.SKIP },
    { id: 'boom-2', type: CARD.EXPLODING },
    { id: 'favor-a', type: CARD.FAVOR },
    { id: 'cat-melon-a', type: CARD.CAT_MELON },
  ]
  const state = createRiggedGame({ players, drawPile, discard: [{ id: 'discard-1', type: CARD.CAT_BEARD }] })
  if (kind === 'future') {
    const played = playCards(state, 0, ['see-future-1'])
    return closeNopeWindow(played.state).state
  }
  if (kind === 'defuse') {
    const drawn = drawCard(
      {
        ...state,
        drawPile: [{ id: 'boom-top', type: CARD.EXPLODING }, ...state.drawPile],
      },
      0,
    )
    return drawn.state
  }
  return state
}

export function createKittensTable({ toggle, lounge }) {
  let lineup = BOT_SEATS
  const root = document.createElement('div')
  root.id = 'kittens'
  root.className = 'ek'
  root.hidden = true
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-label', 'Exploding Kittens table')
  document.body.append(root)

  let state = null
  let selected = []
  let picking = null
  let streak = loadStreak()
  let botCount = 3
  let timer = 0
  let busy = false
  let banterLine = 'Pull up a chair. The pile is waiting.'
  let recorded = false
  let demo = null

  const params = new URLSearchParams(location.search)
  demo = params.get('kittens')

  function later(fn, ms) {
    window.clearTimeout(timer)
    timer = window.setTimeout(fn, ms)
  }

  function setOpen(open) {
    root.hidden = !open
    toggle?.setAttribute('aria-expanded', String(open))
    document.body.classList.toggle('is-kittens', open)
    if (!open) {
      lounge?.release()
      window.clearTimeout(timer)
      busy = false
    }
  }

  function openLobby() {
    lineup = BOT_SEATS
    state = null
    selected = []
    picking = null
    recorded = false
    banterLine = 'Nyx lit the table lamp. GLaDOS counted the deck. Wheatley brought snacks.'
    setOpen(true)
    paint()
  }

  function startMatch(count = botCount, rig = null) {
    botCount = count
    recorded = false
    selected = []
    picking = null
    if (rig) state = rig
    else {
      const seats = [{ id: 'nova-kandy', name: 'Nova Kandy', bot: false }, ...lineup.slice(0, count)]
      state = createGame({ players: seats, seed: Date.now() >>> 0 })
    }
    lounge?.seat(state.players)
    banterLine = 'Cards down. Last one with whiskers wins.'
    setOpen(true)
    paint()
    queueBots()
  }

  function recordEnd() {
    if (!state || state.phase !== 'over' || recorded) return
    recorded = true
    lounge?.release(state.winner)
    const won = state.winner === 'nova-kandy'
    streak = loadStreak()
    if (won) {
      streak.current += 1
      streak.best = Math.max(streak.best, streak.current)
    } else {
      streak.current = 0
    }
    saveStreak(streak)
  }

  function human() {
    return state?.players[HUMAN]
  }

  function apply(result) {
    if (!result?.ok) {
      banterLine = result?.error ?? 'That play does not work.'
      paint()
      return false
    }
    state = result.state
    selected = []
    picking = null
    paint()
    afterChange()
    return true
  }

  function afterChange() {
    if (!state) return
    if (state.phase === 'over') {
      recordEnd()
      paint()
      return
    }
    if (state.phase === 'nope') {
      runNopeWindow()
      return
    }
    if (state.phase === 'favor-give' && state.players[state.favorFrom]?.bot) {
      const gift = chooseGift(state, state.favorFrom)
      apply(giveFavor(state, state.favorFrom, gift.id))
      return
    }
    if (state.phase === 'defuse' && state.players[state.current].bot) {
      later(() => {
        const depth = chooseInsert(state, state.current)
        banterLine = `${state.players[state.current].name}: ${banter(state.players[state.current].id, 'boom')}`
        apply(defuseInsert(state, state.current, depth))
      }, BOT_MS)
      return
    }
    queueBots()
  }

  function runNopeWindow() {
    const pending = state.pending
    const responders = state.players
      .map((player, index) => ({ player, index }))
      .filter(({ player, index }) => player.alive && index !== pending.actor)

    const botNope = responders.find(({ player, index }) => player.bot && chooseNope(state, index))
    if (human()?.alive && human().hand.some((card) => card.type === CARD.NOPE) && pending.actor !== HUMAN) {
      later(() => {
        if (state?.phase === 'nope') apply(closeNopeWindow(state))
      }, NOPE_MS)
      if (botNope && pending.actor === HUMAN) {
        later(() => {
          if (state?.phase !== 'nope') return
          banterLine = `${botNope.player.name}: ${banter(botNope.player.id, 'nope')}`
          apply(playNope(state, botNope.index))
        }, 700)
      }
      return
    }

    later(() => {
      if (state?.phase !== 'nope') return
      if (botNope) {
        banterLine = `${botNope.player.name}: ${banter(botNope.player.id, 'nope')}`
        const noped = playNope(state, botNope.index)
        if (noped.ok) {
          state = noped.state
          paint()
          later(() => {
            if (state?.phase === 'nope') apply(closeNopeWindow(state))
          }, 800)
          return
        }
      }
      apply(closeNopeWindow(state))
    }, pending.actor === HUMAN ? 800 : 500)
  }

  function queueBots() {
    if (!state || busy) return
    if (state.phase !== 'play') return
    const current = state.players[state.current]
    if (!current?.alive) return
    if (!current.bot) return
    busy = true
    later(() => {
      busy = false
      if (!state || state.phase !== 'play' || !state.players[state.current].bot) return
      const choice = chooseTurn(state, state.current)
      const actor = state.players[state.current]
      if (choice.type === 'play') {
        const kind = actor.hand.find((card) => card.id === choice.cardIds[0])?.type
        const event = choice.cardIds.length === 2 ? 'steal' : kind === CARD.ATTACK ? 'attack' : 'play'
        banterLine = `${actor.name}: ${banter(actor.id, event)}`
        apply(playCards(state, state.current, choice.cardIds, { target: choice.target }))
        return
      }
      banterLine = `${actor.name}: ${banter(actor.id, 'draw')}`
      const drawn = drawCard(state, state.current)
      if (drawn.exploded) banterLine = `${actor.name}: ${banter(actor.id, 'out')}`
      apply(drawn)
    }, BOT_MS)
  }

  function onPlaySelected() {
    if (!state || state.current !== HUMAN || state.phase !== 'play') return
    const cards = selected.map((id) => human().hand.find((card) => card.id === id)).filter(Boolean)
    if (cards.length === 2) {
      picking = { kind: 'cats', cardIds: selected.slice() }
      paint()
      return
    }
    if (cards.length !== 1) return
    if (cards[0].type === CARD.FAVOR) {
      picking = { kind: 'favor', cardIds: selected.slice() }
      paint()
      return
    }
    apply(playCards(state, HUMAN, selected))
  }

  function onDraw() {
    if (!state || state.current !== HUMAN || state.phase !== 'play') return
    apply(drawCard(state, HUMAN))
  }

  function paintCard(card, { faceDown = false, small = false } = {}) {
    if (faceDown) return `<div class="ek-card ek-back ${small ? 'is-small' : ''}" aria-hidden="true"></div>`
    const info = CARD_INFO[card.type]
    const tone = card.type === CARD.EXPLODING ? 'boom' : card.type === CARD.DEFUSE ? 'safe' : isCat(card.type) ? 'cat' : 'act'
    return `<button type="button" class="ek-card ek-${tone} ${small ? 'is-small' : ''}" data-card="${card.id}" title="${info.hint}">
      <span class="ek-card-kicker">${info.short}</span>
      <span class="ek-card-name">${info.name}</span>
    </button>`
  }

  function paint() {
    streak = loadStreak()
    if (!state) {
      root.innerHTML = `
        <div class="ek-shell">
          <header class="ek-top">
            <div>
              <p class="ek-kicker">Nova's lounge · tabletop</p>
              <h2>Exploding Kittens</h2>
            </div>
            <button type="button" class="ek-close" data-act="close" aria-label="Close">×</button>
          </header>
          <p class="ek-lead">Sit with the bots. Draw, Defuse, Nope, and try not to explode. Best streak stays in this browser.</p>
          <p class="ek-streak">Streak ${streak.current} · Best ${streak.best}</p>
          <div class="ek-lobby-bots">
            ${BOT_SEATS.map((bot) => `<div class="ek-seat">${face(bot.id, bot.name)}<span>${bot.name}</span></div>`).join('')}
          </div>
          <div class="ek-lobby-actions">
            <button type="button" class="ek-btn" data-act="start-2">Play with 2 bots</button>
            <button type="button" class="ek-btn ek-primary" data-act="start-3">Play with 3 bots</button>
          </div>
        </div>`
      return
    }

    const you = human()
    const opponents = state.players
      .map((player, index) => ({ player, index }))
      .filter(({ index }) => index !== HUMAN)
    const discard = state.discard.at(-1)
    const yourTurn = state.current === HUMAN && state.phase === 'play' && you.alive
    const canNope =
      state.phase === 'nope' &&
      you.alive &&
      state.pending?.actor !== HUMAN &&
      you.hand.some((card) => card.type === CARD.NOPE)

    root.innerHTML = `
      <div class="ek-shell ek-table">
        <header class="ek-top">
          <div>
            <p class="ek-kicker">Exploding Kittens · ${state.turnsLeft > 1 ? `${state.turnsLeft} turns left` : 'table'}</p>
            <h2>${state.phase === 'over' ? 'Round over' : state.players[state.current].name + (state.current === HUMAN ? ' · your turn' : ' is thinking')}</h2>
          </div>
          <p class="ek-streak">Streak ${streak.current} · Best ${streak.best}</p>
          <button type="button" class="ek-close" data-act="close" aria-label="Close">×</button>
        </header>
        <div class="ek-opponents">
          ${opponents
            .map(({ player, index }) => {
              const active = state.current === index && player.alive
              return `<div class="ek-opp ${active ? 'is-active' : ''} ${player.alive ? '' : 'is-out'}">
                <div class="ek-seat">${face(player.id, player.name)}</div>
                <strong>${player.name}</strong>
                <span>${player.alive ? `${player.hand.length} cards` : 'exploded'}</span>
                <div class="ek-mini">${Array.from({ length: Math.min(player.hand.length, 6) }, () => '<i></i>').join('')}</div>
              </div>`
            })
            .join('')}
        </div>
        <p class="ek-banter">${banterLine}</p>
        <div class="ek-piles">
          <div class="ek-pile">
            <div class="ek-card ek-back"></div>
            <p>Draw pile <b>${state.drawPile.length}</b></p>
            <p class="ek-kittens">Kittens left <b>${kittensInPile(state)}</b></p>
          </div>
          <div class="ek-pile">
            ${discard ? paintCard(discard, { small: true }) : '<div class="ek-card ek-empty is-small"></div>'}
            <p>Discard <b>${state.discard.length}</b></p>
          </div>
        </div>
        <p class="ek-log">${state.log.at(-1) ?? ''}</p>
        <div class="ek-hand" aria-label="Your hand">
          ${
            you.alive
              ? you.hand
                  .map((card) => {
                    const on = selected.includes(card.id)
                    return paintCard(card).replace('class="ek-card', `class="ek-card${on ? ' is-picked' : ''}`)
                  })
                  .join('')
              : '<p class="ek-lead">You exploded. Watch the rest, or deal again.</p>'
          }
        </div>
        <div class="ek-actions">
          <button type="button" class="ek-btn" data-act="play" ${yourTurn && selected.length ? '' : 'disabled'}>Play</button>
          <button type="button" class="ek-btn ek-primary" data-act="draw" ${yourTurn ? '' : 'disabled'}>Draw</button>
          ${canNope ? '<button type="button" class="ek-btn ek-nope" data-act="nope">Nope!</button>' : ''}
        </div>
        ${modalHtml()}
      </div>`
  }

  function modalHtml() {
    if (!state) return ''
    if (state.phase === 'over') {
      const won = state.winner === 'nova-kandy'
      const winner = state.players.find((player) => player.id === state.winner)
      return `<div class="ek-modal" role="dialog" aria-label="Round result">
        <h3>${won ? 'You kept your whiskers.' : `${winner?.name ?? 'A bot'} wins.`}</h3>
        <p>${won ? 'The pile went quiet. Deal again if you want a longer streak.' : 'The kitten found you. The lounge still has a chair.'}</p>
        <p class="ek-streak">Streak ${streak.current} · Best ${streak.best}</p>
        <button type="button" class="ek-btn ek-primary" data-act="again">Play again</button>
      </div>`
    }
    if (state.phase === 'defuse' && state.current === HUMAN) {
      return `<div class="ek-modal" role="dialog" aria-label="Hide the kitten">
        <h3>Defused. Hide the kitten.</h3>
        <p>Pick how deep it goes back into the draw pile.</p>
        <div class="ek-depths">
          ${INSERT_DEPTHS.map((depth) => `<button type="button" class="ek-btn" data-insert="${depth}">${depth}</button>`).join('')}
        </div>
      </div>`
    }
    if (state.future && state.current === HUMAN && state.phase === 'play') {
      return `<div class="ek-modal" role="dialog" aria-label="See the Future">
        <h3>See the Future</h3>
        <p>Top of the pile, left to right. Only you can see this.</p>
        <div class="ek-future">${state.future.map((card) => paintCard(card, { small: true })).join('') || '<p>The pile is empty.</p>'}</div>
        <button type="button" class="ek-btn ek-primary" data-act="hide-future">Keep it to yourself</button>
      </div>`
    }
    if (picking) {
      const targets = state.players
        .map((player, index) => ({ player, index }))
        .filter(({ player, index }) => index !== HUMAN && player.alive && player.hand.length)
      return `<div class="ek-modal" role="dialog" aria-label="Pick a player">
        <h3>${picking.kind === 'cats' ? 'Steal from whom?' : 'Ask whom for a favour?'}</h3>
        <div class="ek-depths">
          ${targets.map(({ player, index }) => `<button type="button" class="ek-btn" data-target="${index}">${player.name}</button>`).join('')}
        </div>
        <button type="button" class="ek-btn" data-act="cancel-pick">Cancel</button>
      </div>`
    }
    if (state.phase === 'favor-give' && state.favorFrom === HUMAN) {
      return `<div class="ek-modal" role="dialog" aria-label="Give a card">
        <h3>Hand over a card</h3>
        <div class="ek-future">${human()
          .hand.map((card) => `<button type="button" class="ek-btn" data-give="${card.id}">${cardLabel(card)}</button>`)
          .join('')}</div>
      </div>`
    }
    if (state.phase === 'nope' && state.pending) {
      const actor = state.players[state.pending.actor]
      const name = CARD_INFO[state.pending.card?.type]?.name ?? 'that play'
      return `<div class="ek-modal ek-nope-window" role="dialog" aria-label="Nope window">
        <h3>${state.pending.cancelled ? 'Noped!' : `${actor.name} played ${name}`}</h3>
        <p>Quick: Nope cancels it. Another Nope brings it back.</p>
      </div>`
    }
    return ''
  }

  root.addEventListener('click', (event) => {
    const btn = event.target.closest('button')
    if (!btn) return
    const act = btn.dataset.act
    if (act === 'close') {
      setOpen(false)
      return
    }
    if (act === 'start-2') return startMatch(2)
    if (act === 'start-3') return startMatch(3)
    if (act === 'again') return startMatch(botCount)
    if (act === 'play') return onPlaySelected()
    if (act === 'draw') return onDraw()
    if (act === 'nope') return apply(playNope(state, HUMAN))
    if (act === 'hide-future') {
      state.future = null
      paint()
      return
    }
    if (act === 'cancel-pick') {
      picking = null
      paint()
      return
    }
    if (btn.dataset.insert) return apply(defuseInsert(state, HUMAN, btn.dataset.insert))
    if (btn.dataset.target != null) {
      const target = Number(btn.dataset.target)
      const cardIds = picking.cardIds
      picking = null
      apply(playCards(state, HUMAN, cardIds, { target }))
      return
    }
    if (btn.dataset.give) return apply(giveFavor(state, HUMAN, btn.dataset.give))
    if (btn.dataset.card && state?.phase === 'play' && state.current === HUMAN) {
      const id = btn.dataset.card
      if (!human().hand.some((card) => card.id === id)) return
      if (selected.includes(id)) selected = selected.filter((item) => item !== id)
      else if (selected.length < 2) selected = [...selected, id]
      else selected = [id]
      paint()
    }
  })

  toggle?.addEventListener('click', () => {
    if (root.hidden) openLobby()
    else setOpen(false)
  })

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return
    const key = event.key.toLowerCase()
    if (key === 'k') {
      if (root.hidden) openLobby()
      else setOpen(false)
    }
    if (key === 'escape' && !root.hidden) setOpen(false)
  })

  if (demo === '1' || demo === 'lobby') openLobby()
  if (demo === 'table') startMatch(3, riggedTable('table'))
  if (demo === 'future') startMatch(3, riggedTable('future'))
  if (demo === 'defuse') startMatch(3, riggedTable('defuse'))

  return {
    deal(guests) {
      lineup = guests
      startMatch(guests.length)
    },
    open: openLobby,
    close: () => setOpen(false),
    isOpen: () => !root.hidden,
  }
}
