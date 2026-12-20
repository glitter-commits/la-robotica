// The Homes card: tap one home, then another, and the two residents swap houses.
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

export function createHomesPanel({ toggle, panel, onNote }) {
  const list = panel.querySelector('#homes-list')
  const hint = panel.querySelector('#homes-hint')
  const reset = panel.querySelector('#homes-reset')
  const copy = panel.querySelector('#homes-copy')
  const wander = panel.querySelector('#homes-wander')
  const close = panel.querySelector('#homes-close')
  let picked = null

  function render() {
    list.replaceChildren(
      ...getHomes().map((home) => {
        const item = document.createElement('li')
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.house = home.house
        button.className = home.house === picked ? 'picked' : ''
        button.innerHTML = `<span class="num"></span><span class="who"></span><span class="style"></span>`
        button.querySelector('.num').textContent = home.house
        button.querySelector('.who').textContent = home.name
        // House style from lantern-lane.json (drawn in Unreal): show it as a small tinted tag.
        const style = button.querySelector('.style')
        if (home.style) {
          style.textContent = home.style
          style.style.background = home.tint ?? 'transparent'
          style.title = `${home.style} house${home.mirror ? ', mirrored' : ''}`
        } else {
          style.remove()
        }
        item.append(button)
        return item
      }),
    )
    const pickedHome = getHomes().find((home) => home.house === picked)
    hint.textContent = pickedHome
      ? `Who should ${pickedHome.name} swap homes with?`
      : 'Tap a home, then another, and they swap.'
    reset.disabled = !isMoved()
    wander.checked = neighboursWander()
  }

  function open(show = panel.hidden) {
    panel.hidden = !show
    toggle.setAttribute('aria-expanded', String(show))
    if (show) render()
    else picked = null
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-house]')
    if (!button) return
    const house = Number(button.dataset.house)
    if (picked === null) {
      picked = house
      render()
      return
    }
    if (picked !== house) {
      const result = swapHomes(picked, house)
      if (result) onNote(`${result.moved[0]} is in house ${picked} now, and ${result.moved[1]} is in house ${house}.`)
    }
    picked = null
    render()
  })

  reset.addEventListener('click', () => {
    resetHomes()
    picked = null
    onNote('Everyone is back in their usual homes.')
  })

  wander.addEventListener('change', () => setNeighboursWander(wander.checked))

  copy.addEventListener('click', async () => {
    const text = JSON.stringify(exportHomes(), null, 2)
    try {
      await navigator.clipboard.writeText(text)
      onNote('Copied the street list. It matches lantern-lane.json, so Unreal can read it.')
    } catch {
      onNote('Could not copy here. Try again from a desktop browser.')
    }
  })

  toggle.addEventListener('click', () => open())
  close.addEventListener('click', () => open(false))
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return
    const key = event.key.toLowerCase()
    if (key === 'h') open()
    if (key === 'escape' && !panel.hidden) open(false)
  })

  onHomesChange(() => {
    if (!panel.hidden) render()
  })

  return { open }
}
