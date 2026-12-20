// HUD glue: icons in the dock, the "Looking at …" chip, and the world hooks the panels use.
import { icons } from './icons.js'

export function fillIcons(root = document) {
  for (const slot of root.querySelectorAll('[data-icon]')) slot.innerHTML = icons[slot.dataset.icon] ?? ''
}

// The panels are made before the 3D town exists (and even if WebGL is off),
// so they talk to it through this object, which main.js fills in later.
export function createWorldHooks() {
  const releaseListeners = new Set()
  return {
    focus: () => false,
    focusHouse: () => false,
    release: () => {},
    now: () => null,
    activity: () => null,
    onRelease(listener) {
      releaseListeners.add(listener)
    },
    emitRelease() {
      for (const listener of releaseListeners) listener()
    },
  }
}

export function bindFocusChip(glide, world) {
  const chip = document.querySelector('#focus-chip')
  const text = document.querySelector('#focus-text')
  const back = document.querySelector('#focus-back')
  if (!chip) return
  back.innerHTML = `${icons.back}<span>Back to Nova</span>`
  back.addEventListener('click', () => glide.release())
  glide.onChange((label) => {
    if (label !== null) {
      text.textContent = `Looking at ${label}`
      chip.hidden = false
      requestAnimationFrame(() => chip.classList.add('is-open'))
    } else {
      chip.classList.remove('is-open')
      setTimeout(() => {
        if (!glide.active) chip.hidden = true
      }, 240)
      world.emitRelease()
    }
  })
}
