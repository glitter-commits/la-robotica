// Open and close a [hidden] panel with a CSS transition (.is-open), so panels glide instead of popping.
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function showPanel(el, show) {
  clearTimeout(el._hideTimer)
  if (show) {
    el.hidden = false
    // Next frame, so the browser sees the closed state before the open one.
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-open')))
    return
  }
  el.classList.remove('is-open')
  if (reduced()) {
    el.hidden = true
    return
  }
  el._hideTimer = setTimeout(() => {
    el.hidden = true
  }, 240)
}
