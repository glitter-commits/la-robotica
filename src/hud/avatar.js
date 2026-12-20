// Round resident headshot with a soft initials fallback (Gemma and Alannah have no headshot yet).
import { portraitSrc } from '../residents.js'

function initials(name) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function hexColour(color) {
  if (typeof color === 'string') return color
  return `#${(color ?? 0xecc472).toString(16).padStart(6, '0')}`
}

export function makeAvatar({ id, name, color }, size = 'md') {
  const box = document.createElement('span')
  box.className = `avatar avatar-${size}`
  box.style.setProperty('--ring', hexColour(color))
  const fallback = document.createElement('span')
  fallback.className = 'avatar-initials'
  fallback.textContent = initials(name ?? id)
  box.append(fallback)
  const img = document.createElement('img')
  img.alt = ''
  img.loading = 'lazy'
  img.decoding = 'async'
  img.src = portraitSrc(id)
  img.addEventListener('error', () => img.remove(), { once: true })
  box.append(img)
  return box
}
