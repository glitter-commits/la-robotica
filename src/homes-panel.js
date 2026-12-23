// The Homes drawer: tap a home to glide the camera to that house on Lantern Loop and see what its resident is
// up to today. "Swap homes" then lets two residents trade houses. "Back to usual homes" and
// "Copy for Unreal" stay at the bottom. The export shape is exportHomes() from homes.js, unchanged.
import scheduleData from './data/town-schedule.json'
import {
  exportHomes,
  getHomes,
  isMoved,
  neighboursWander,
  onHomesChange,
  resetHomes,
  setNeighboursWander,
  swapHomes,
} from './homes.js'
import { makeAvatar } from './hud/avatar.js'
import { icons } from './hud/icons.js'
import { showPanel } from './hud/motion.js'
import { toast } from './hud/toast.js'
import { createInteriorPreview, roomFor } from './interiors.js'
import { routinesFor } from './schedule.js'

const BLOCKS = ['morning', 'afternoon', 'evening', 'night']
const scheduleById = new Map(
  scheduleData.residents.map((entry) => [entry.id === 'elle-woods-v2' ? 'elle-woods' : entry.id, entry]),
)
const STATUS_LABEL = { working: 'Working', idle: 'Pottering', sesh: 'At the sesh', sleeping: 'Asleep' }

export function createHomesPanel({ toggle, panel, residents = [], world }) {
  const list = panel.querySelector('#homes-list')
  const hint = panel.querySelector('#homes-hint')
  const detail = panel.querySelector('#homes-detail')
  const reset = panel.querySelector('#homes-reset')
  const copy = panel.querySelector('#homes-copy')
  const wander = panel.querySelector('#homes-wander')
  const close = panel.querySelector('#homes-close')
  const colourById = new Map(residents.map((resident) => [resident.id, resident.color]))
  const jobById = new Map(residents.map((resident) => [resident.id, resident]))
  let inspected = null // house number being looked at
  let swapping = false
  const previewCanvas = document.createElement('canvas')
  previewCanvas.className = 'room-preview'
  previewCanvas.hidden = true
  previewCanvas.setAttribute('aria-label', 'Room preview')
  const preview = createInteriorPreview(previewCanvas)

  function render() {
    const homes = getHomes()
    list.replaceChildren(
      ...homes.map((home) => {
        const item = document.createElement('li')
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.house = home.house
        button.classList.toggle('picked', home.house === inspected)
        button.classList.toggle('swap-target', swapping && home.house !== inspected)
        button.setAttribute('aria-pressed', String(home.house === inspected))
        const num = document.createElement('span')
        num.className = 'num'
        num.textContent = home.house
        const name = document.createElement('span')
        name.className = 'who'
        name.textContent = home.name
        button.append(num, makeAvatar({ id: home.id, name: home.name, color: colourById.get(home.id) }, 'xs'), name)
        // House style from lantern-lane.json (drawn in Unreal): a small tinted tag.
        if (home.style) {
          const style = document.createElement('span')
          style.className = 'style'
          style.textContent = home.style
          style.style.background = home.tint ?? 'transparent'
          style.title = `${home.style} house${home.mirror ? ', mirrored' : ''}`
          button.append(style)
        }
        item.append(button)
        return item
      }),
    )
    const picked = homes.find((home) => home.house === inspected)
    hint.textContent = swapping && picked
      ? `Who should ${picked.name} swap homes with? Tap their house.`
      : 'Tap a home to glide over and have a look.'
    reset.disabled = !isMoved()
    wander.checked = neighboursWander()
    renderDetail(picked)
  }

  function renderDetail(home) {
    if (!home) {
      detail.hidden = true
      detail.replaceChildren()
      return
    }
    detail.hidden = false
    const resident = jobById.get(home.id)
    const now = world.now?.()
    const live = now ? routinesFor(now.block, now.hour)[home.id] : null
    const schedule = scheduleById.get(home.id)?.schedule

    const head = document.createElement('div')
    head.className = 'detail-head'
    head.append(makeAvatar({ id: home.id, name: home.name, color: colourById.get(home.id) }, 'lg'))
    const copyBox = document.createElement('div')
    const title = document.createElement('p')
    title.className = 'detail-name'
    title.textContent = home.name
    const sub = document.createElement('p')
    sub.className = 'detail-sub'
    sub.textContent = [`House ${home.house}`, home.style && `${home.style} house`, resident?.job].filter(Boolean).join(' · ')
    copyBox.append(title, sub)
    head.append(copyBox)

    const nowRow = document.createElement('p')
    nowRow.className = 'detail-now'
    const chip = document.createElement('span')
    chip.className = `status-chip status-${live?.status ?? 'idle'}`
    chip.textContent = home.id === 'nova-kandy' ? 'That’s you' : STATUS_LABEL[live?.status] ?? 'Around town'
    const doing = document.createElement('span')
    doing.textContent = home.id === 'nova-kandy'
      ? 'Wandering the Loop'
      : live?.activity ?? world.activity?.(home.id) ?? resident?.job ?? ''
    nowRow.append(chip, doing)

    const day = document.createElement('ol')
    day.className = 'detail-day'
    for (const block of BLOCKS) {
      const slot = schedule?.[block]
      if (!slot) continue
      const row = document.createElement('li')
      if (now?.block === block) row.className = 'current'
      const when = document.createElement('span')
      when.className = 'when'
      when.textContent = block
      const where = document.createElement('span')
      where.textContent = slot.location
      row.append(when, where)
      day.append(row)
    }

    const actions = document.createElement('div')
    actions.className = 'detail-actions'
    const look = document.createElement('button')
    look.type = 'button'
    look.className = 'ghost'
    look.innerHTML = `${icons.eye}<span>Find them</span>`
    look.addEventListener('click', () => world.focus(home.id, home.name))
    const swap = document.createElement('button')
    swap.type = 'button'
    swap.className = swapping ? 'ghost active' : 'ghost'
    swap.innerHTML = `${icons.swap}<span>${swapping ? 'Cancel swap' : 'Swap homes'}</span>`
    swap.addEventListener('click', () => {
      swapping = !swapping
      render()
    })
    actions.append(look, swap)

    const room = roomFor(home.id)
    previewCanvas.hidden = !room
    if (room) {
      const visit = document.createElement('button')
      visit.type = 'button'
      visit.className = 'ghost'
      visit.innerHTML = `${icons.home}<span>Look inside</span>`
      visit.addEventListener('click', () => world.enterRoom?.(home.id))
      actions.append(visit)
      void preview.show(home.id)
    } else {
      preview.clear()
    }

    detail.replaceChildren(head, nowRow, previewCanvas, ...(day.children.length ? [day] : []), actions)
  }

  function inspect(house) {
    const home = getHomes().find((entry) => entry.house === house)
    if (!home) return
    inspected = house
    swapping = false
    // Glide to the house itself; "Find them" glides to wherever the resident is now.
    if (!world.focusHouse(house, `${home.name}'s home, No. ${house}`)) world.focus(home.id, home.name)
    render()
  }

  function open(show = panel.hidden) {
    showPanel(panel, show)
    toggle.setAttribute('aria-expanded', String(show))
    if (show) render()
    else {
      inspected = null
      swapping = false
      preview.clear()
      previewCanvas.hidden = true
      world.release?.()
    }
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-house]')
    if (!button) return
    const house = Number(button.dataset.house)
    if (swapping && inspected !== null && house !== inspected) {
      const from = inspected
      const result = swapHomes(from, house)
      swapping = false
      if (result) {
        toast({ text: `${result.moved[0]} is in house ${from} now, and ${result.moved[1]} is in house ${house}.`, tone: 'ok', icon: 'swap' })
      }
      render()
      return
    }
    if (house === inspected) {
      inspected = null
      swapping = false
      world.release?.()
      render()
      return
    }
    inspect(house)
  })

  reset.addEventListener('click', () => {
    resetHomes()
    swapping = false
    toast({ text: 'Everyone is back in their usual homes.', tone: 'ok', icon: 'reset' })
  })

  wander.addEventListener('change', () => {
    setNeighboursWander(wander.checked)
    toast(wander.checked ? 'Neighbours may move on their own now and then.' : 'Neighbours will stay put.')
  })

  copy.addEventListener('click', async () => {
    const text = JSON.stringify(exportHomes(), null, 2)
    try {
      await navigator.clipboard.writeText(text)
      copy.classList.add('done')
      setTimeout(() => copy.classList.remove('done'), 1600)
      toast({ text: 'Copied the street list. It matches lantern-lane.json, so Unreal can read it.', tone: 'ok', icon: 'copy' })
    } catch {
      toast({ text: 'Could not copy here. Try again from a desktop browser.', tone: 'warn' })
    }
  })

  close.innerHTML = icons.close
  reset.insertAdjacentHTML('afterbegin', icons.reset)
  copy.insertAdjacentHTML('afterbegin', icons.copy)
  toggle.addEventListener('click', () => open())
  close.addEventListener('click', () => open(false))
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return
    const key = event.key.toLowerCase()
    if (key === 'h') open()
    if (key === 'escape' && !panel.hidden) open(false)
  })

  // When the camera lets go (Nova moved, or "Back to Nova"), drop the highlight too.
  world.onRelease?.(() => {
    if (inspected === null) return
    inspected = null
    swapping = false
    if (!panel.hidden) render()
  })

  onHomesChange(() => {
    if (!panel.hidden) render()
  })

  return { open }
}
