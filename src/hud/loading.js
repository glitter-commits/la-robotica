// "Loading the town…" screen with a real progress bar.
// Progress comes from the window event 'larobotica:load-progress' with detail { done, total, label },
// sent by main.js as Nova, each resident, the garden and the decor finish loading.
// The town opens as soon as Nova is ready (or after a short wait), then a slim pill keeps
// counting neighbours until everyone has arrived.

const OPEN_AFTER_MS = 9000

export function createLoadingScreen() {
  const screen = document.querySelector('#loader')
  const bar = document.querySelector('#loader-bar')
  const step = document.querySelector('#loader-step')
  const pill = document.querySelector('#arrivals')
  const pillBar = document.querySelector('#arrivals-bar')
  const pillText = document.querySelector('#arrivals-text')
  if (!screen) return { ready() {}, fail() {} }

  let shown = 0
  let target = 0.06
  let opened = false
  let finished = false
  let raf = 0
  let novaReady = false
  const started = performance.now()

  function paint() {
    shown += (target - shown) * 0.12
    if (Math.abs(target - shown) < 0.001) shown = target
    const pct = `${(shown * 100).toFixed(1)}%`
    bar.style.width = pct
    if (pillBar) pillBar.style.width = pct
    bar.parentElement?.setAttribute('aria-valuenow', String(Math.round(shown * 100)))
    if (!opened && (novaReady || performance.now() - started > OPEN_AFTER_MS)) open()
    if (finished && shown >= 0.999) {
      pill?.classList.remove('is-open')
      setTimeout(() => pill && (pill.hidden = true), 400)
      return
    }
    raf = requestAnimationFrame(paint)
  }

  function open() {
    opened = true
    screen.classList.add('is-done')
    setTimeout(() => (screen.hidden = true), 700)
    if (!finished && pill) {
      pill.hidden = false
      requestAnimationFrame(() => pill.classList.add('is-open'))
    }
  }

  window.addEventListener('larobotica:load-progress', (event) => {
    const { done = 0, total = 1, label = '' } = event.detail ?? {}
    target = Math.max(target, Math.min(1, total ? done / total : 1))
    if (label) step.textContent = label
    if (done >= 1) novaReady = true // Nova loads first
    if (pillText) pillText.textContent = `Neighbours arriving · ${Math.max(0, done - 1)} of ${Math.max(0, total - 1)}`
    if (done >= total) {
      finished = true
      target = 1
    }
  })

  raf = requestAnimationFrame(paint)

  return {
    // The town is drawing: let the screen go even if no progress events come.
    ready() {
      step.textContent = 'Opening the plaza…'
      target = Math.max(target, 0.12)
    },
    fail(text) {
      cancelAnimationFrame(raf)
      step.textContent = text
      screen.classList.add('is-error')
    },
  }
}
