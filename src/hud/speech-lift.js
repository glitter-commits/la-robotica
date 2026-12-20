// Keeps the Feed/Homes dock and the "Neighbours arriving" pill clear of the speech card.
// On phones the card is nearly full width and sits on the same line as the dock, so while
// someone is talking the dock and pill lift above it (CSS reads --speech-lift on <html>:
// the gap from the bottom of the screen to the top of the card).
export function bindSpeechLift(card = document.querySelector('#speech')) {
  if (!card) return
  const root = document.documentElement
  const sync = () => {
    const showing = !card.hidden
    root.classList.toggle('is-speaking', showing)
    root.style.setProperty('--speech-lift', showing ? `${Math.ceil((parseFloat(getComputedStyle(card).bottom) || 0) + card.offsetHeight) + 10}px` : '0px')
  }
  new MutationObserver(sync).observe(card, { attributes: true, attributeFilter: ['hidden'] })
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(card)
  window.addEventListener('resize', sync)
  sync()
}
