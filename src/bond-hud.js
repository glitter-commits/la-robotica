import { portraitSrc } from './residents.js'

export function paintHearts(node, count) {
  const capped = Math.max(0, Math.min(5, count || 0))
  node.replaceChildren()
  for (let i = 0; i < 5; i += 1) {
    const heart = document.createElement('span')
    heart.className = i < capped ? 'heart is-lit' : 'heart'
    heart.textContent = '♥'
    node.append(heart)
  }
  node.setAttribute('aria-label', `${capped} of 5 hearts`)
}

export function paintPortrait(img, monogram, id, name) {
  const src = id ? portraitSrc(id) : ''
  const letter = (name || 'L').trim().charAt(0).toUpperCase() || 'L'
  if (!src) {
    img.hidden = true
    img.removeAttribute('src')
    img.alt = ''
    monogram.hidden = false
    monogram.textContent = letter
    return
  }
  monogram.hidden = true
  img.hidden = false
  img.src = src
  img.alt = name || ''
}

export function paintFavour(box, favour, onChoose) {
  box.hidden = !favour
  if (!favour) return
  box.querySelector('#favour-text').textContent = favour.text
  const reply = box.querySelector('#favour-reply')
  reply.hidden = true
  reply.textContent = ''
  const choices = box.querySelector('#favour-choices')
  choices.hidden = false
  choices.replaceChildren()
  favour.choices.forEach((choice, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = choice.label
    button.addEventListener('click', () => onChoose(favour, index))
    choices.append(button)
  })
}

export function paintFavourReply(box, reply) {
  box.querySelector('#favour-choices').hidden = true
  const node = box.querySelector('#favour-reply')
  node.hidden = false
  node.textContent = reply
}

export function createStoryPlayer(els, { scene, nameOf, onDone }) {
  if (!scene?.steps?.length) return { isOpen: () => false, show() {} }
  let index = 0
  let open = false

  const paint = () => {
    const step = scene.steps[index]
    els.title.textContent = scene.title
    els.place.textContent = scene.place || ''
    els.place.hidden = !scene.place
    switch (step.kind) {
      case 'narration':
        paintPortrait(els.portrait, els.monogram, '', 'The lane')
        els.who.textContent = 'The lane'
        els.line.textContent = step.text
        break
      case 'line':
        paintPortrait(els.portrait, els.monogram, step.speaker, nameOf(step.speaker))
        els.who.textContent = nameOf(step.speaker)
        els.line.textContent = step.text
        break
      default: {
        const unknown = step.kind
        throw new Error(`Unknown story step: ${String(unknown)}`)
      }
    }
    els.next.textContent = index >= scene.steps.length - 1 ? 'Back to the lane' : 'Continue'
  }

  els.next.addEventListener('click', () => {
    if (!open) return
    if (index >= scene.steps.length - 1) {
      open = false
      els.card.hidden = true
      onDone()
      return
    }
    index += 1
    paint()
  })

  return {
    isOpen: () => open,
    show() {
      index = 0
      open = true
      els.card.hidden = false
      paint()
    },
  }
}
