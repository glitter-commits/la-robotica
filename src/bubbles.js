// Little floating indicators above residents' heads: a speech bubble while they talk to
// you, a thought cloud when you're close enough to chat, "…" when two neighbours are
// chatting, a phone when they're scrolling TownLink, a sparkle when they look at the sky.
// One sprite per resident, textures drawn once on a canvas (no image files to load).

import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'

const CREAM = '#fff6e4'
const INK = '#2a1838'
const GOLD = '#d9a84a'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function dots(ctx, cx, cy, gap, r, color = INK) {
  ctx.fillStyle = color
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath()
    ctx.arc(cx + i * gap, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

function bubbleBody(ctx, w, h) {
  ctx.shadowColor = 'rgba(20, 8, 30, 0.35)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 3
  ctx.fillStyle = CREAM
  roundRect(ctx, 14, 12, w - 28, h - 52, 34)
  ctx.fill()
  // Tail pointing down at the speaker.
  ctx.beginPath()
  ctx.moveTo(w / 2 - 16, h - 42)
  ctx.lineTo(w / 2 - 2, h - 14)
  ctx.lineTo(w / 2 + 14, h - 42)
  ctx.closePath()
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 4
  roundRect(ctx, 14, 12, w - 28, h - 52, 34)
  ctx.stroke()
}

function drawTalk() {
  const [c, ctx] = canvas(192, 144)
  bubbleBody(ctx, 192, 144)
  dots(ctx, 96, 58, 30, 9)
  return c
}

function drawChat() {
  const [c, ctx] = canvas(192, 144)
  bubbleBody(ctx, 192, 144)
  dots(ctx, 96, 58, 26, 7, '#7a5a8c')
  return c
}

function drawThink() {
  const [c, ctx] = canvas(192, 160)
  ctx.shadowColor = 'rgba(20, 8, 30, 0.3)'
  ctx.shadowBlur = 10
  ctx.fillStyle = CREAM
  const puffs = [[60, 62, 34], [96, 46, 40], [134, 62, 34], [80, 84, 30], [116, 84, 30]]
  for (const [x, y, r] of puffs) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(88, 126, 11, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(80, 148, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  dots(ctx, 98, 68, 24, 7, GOLD)
  return c
}

function drawPhone() {
  const [c, ctx] = canvas(160, 160)
  ctx.shadowColor = 'rgba(20, 8, 30, 0.35)'
  ctx.shadowBlur = 10
  ctx.fillStyle = CREAM
  ctx.beginPath()
  ctx.arc(80, 80, 62, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = INK
  roundRect(ctx, 58, 40, 44, 80, 9)
  ctx.fill()
  ctx.fillStyle = '#9b7fe0'
  roundRect(ctx, 63, 50, 34, 56, 4)
  ctx.fill()
  ctx.fillStyle = CREAM
  for (let i = 0; i < 3; i += 1) roundRect(ctx, 67, 56 + i * 16, 26 - i * 6, 7, 3), ctx.fill()
  return c
}

function drawStar() {
  const [c, ctx] = canvas(160, 160)
  ctx.fillStyle = '#ffe9a8'
  ctx.shadowColor = 'rgba(255, 220, 140, 0.9)'
  ctx.shadowBlur = 22
  ctx.beginPath()
  const cx = 80
  const cy = 80
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? 56 : 14
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.fill()
  return c
}

const KINDS = {
  talk: { draw: drawTalk, scale: [0.72, 0.54], rise: 0 },
  chat: { draw: drawChat, scale: [0.5, 0.375], rise: -0.05 },
  think: { draw: drawThink, scale: [0.62, 0.52], rise: 0.02 },
  phone: { draw: drawPhone, scale: [0.36, 0.36], rise: -0.08 },
  star: { draw: drawStar, scale: [0.34, 0.34], rise: 0.05 },
}

let textures = null
function texturesFor() {
  if (textures) return textures
  textures = {}
  for (const [kind, spec] of Object.entries(KINDS)) {
    const tex = new CanvasTexture(spec.draw())
    tex.colorSpace = SRGBColorSpace
    textures[kind] = tex
  }
  return textures
}

// Springy pop: overshoots a touch then settles.
function popCurve(t) {
  if (t >= 1) return 1
  const c = 2.2
  const u = t - 1
  return 1 + (c + 1) * u * u * u + c * u * u
}

export function createBubbles() {
  const entries = new Map()

  function entryFor(npc) {
    let entry = entries.get(npc)
    if (entry) return entry
    const sprite = new Sprite(new SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0 }))
    sprite.renderOrder = 10
    sprite.visible = false
    sprite.center.set(0.5, 0)
    npc.root.add(sprite)
    entry = { sprite, kind: null, want: null, age: 0, vis: 0, seed: Math.random() * 10 }
    entries.set(npc, entry)
    return entry
  }

  // want: map of npc -> kind (or null). Call once per frame.
  function update(dt, wants, time) {
    const tex = texturesFor()
    for (const [npc, want] of wants) {
      const entry = entryFor(npc)
      entry.want = want
    }
    for (const [npc, entry] of entries) {
      const want = wants.get(npc) ?? null
      if (entry.kind !== want) {
        entry.vis -= dt * 7
        if (entry.vis <= 0 || !entry.kind) {
          entry.vis = 0
          entry.kind = want
          entry.age = 0
          if (want) {
            entry.sprite.material.map = tex[want]
            entry.sprite.material.needsUpdate = true
          }
        }
      } else if (entry.kind) {
        entry.vis = Math.min(1, entry.vis + dt * 6)
      }
      const spec = entry.kind ? KINDS[entry.kind] : null
      if (!spec) {
        entry.sprite.visible = false
        continue
      }
      entry.age += dt
      const pop = popCurve(Math.min(1, entry.age / 0.38))
      const s = pop * (0.35 + 0.65 * entry.vis)
      entry.sprite.visible = true
      entry.sprite.scale.set(spec.scale[0] * s, spec.scale[1] * s, 1)
      entry.sprite.material.opacity = Math.min(1, entry.vis * 1.2)
      const top = npc.hover ? 2.15 : 2.42
      entry.sprite.position.y = top + spec.rise + Math.sin(time * 2.1 + entry.seed) * 0.035
      entry.sprite.material.rotation = entry.kind === 'star' ? time * 0.6 : Math.sin(time * 1.6 + entry.seed) * 0.04
    }
  }

  return { update }
}
