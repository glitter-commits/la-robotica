// Little glass toasts at the top centre: "Copied for Unreal", "Gemma posted", and so on.
import { icons } from './icons.js'

let stack = null

function ensureStack() {
  if (stack) return stack
  stack = document.createElement('div')
  stack.className = 'toast-stack'
  stack.setAttribute('role', 'status')
  stack.setAttribute('aria-live', 'polite')
  document.body.append(stack)
  return stack
}

// toast('text') or toast({ text, tone: 'ok' | 'warn' | 'info', icon, avatar, onClick, seconds })
export function toast(options) {
  const { text, tone = 'info', icon, avatar, onClick, seconds = 3.6 } =
    typeof options === 'string' ? { text: options } : options
  const host = ensureStack()
  const item = document.createElement(onClick ? 'button' : 'div')
  if (onClick) item.type = 'button'
  item.className = `toast toast-${tone}`
  if (avatar) item.append(avatar)
  else if (icon || tone === 'ok') {
    const glyph = document.createElement('span')
    glyph.className = 'toast-icon'
    glyph.innerHTML = icons[icon ?? 'check'] ?? ''
    item.append(glyph)
  }
  const copy = document.createElement('span')
  copy.className = 'toast-text'
  copy.textContent = text
  item.append(copy)
  host.append(item)
  while (host.children.length > 3) host.firstElementChild.remove()
  requestAnimationFrame(() => requestAnimationFrame(() => item.classList.add('is-in')))

  const leave = () => {
    item.classList.remove('is-in')
    item.classList.add('is-out')
    setTimeout(() => item.remove(), 260)
  }
  const timer = setTimeout(leave, seconds * 1000)
  if (onClick) {
    item.addEventListener('click', () => {
      clearTimeout(timer)
      onClick()
      leave()
    })
  }
  return leave
}
