// Soft footstep dust: a small pool of sprites puffed at Nova's feet on each step,
// bigger when running and when skidding to a stop. Dimmed after dark so it doesn't glow.

import { CanvasTexture, Color, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'

const POOL = 28

function puffTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  g.addColorStop(0, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.5, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

export function createDust(scene) {
  const tex = puffTexture()
  const tint = new Color(0xd8c3a0)
  const puffs = []
  for (let i = 0; i < POOL; i += 1) {
    const sprite = new Sprite(new SpriteMaterial({ map: tex, color: tint.clone(), transparent: true, depthWrite: false, opacity: 0 }))
    sprite.visible = false
    scene.add(sprite)
    puffs.push({ sprite, age: 0, life: 0, vx: 0, vy: 0, vz: 0, size: 0 })
  }
  let next = 0
  let brightness = 1

  function emit(x, z, strength = 1, dirX = 0, dirZ = 0) {
    const count = strength > 1.4 ? 3 : strength > 0.9 ? 2 : 1
    for (let i = 0; i < count; i += 1) {
      const p = puffs[next]
      next = (next + 1) % POOL
      const a = Math.random() * Math.PI * 2
      const spread = 0.25 + Math.random() * 0.3
      p.age = 0
      p.life = 0.55 + Math.random() * 0.4 + strength * 0.15
      p.vx = Math.cos(a) * spread - dirX * 0.4
      p.vz = Math.sin(a) * spread - dirZ * 0.4
      p.vy = 0.25 + Math.random() * 0.25
      p.size = (0.22 + Math.random() * 0.12) * (0.7 + strength * 0.4)
      p.sprite.position.set(x + Math.cos(a) * 0.12, 0.08, z + Math.sin(a) * 0.12)
      p.sprite.material.rotation = Math.random() * Math.PI
      p.sprite.visible = true
    }
  }

  function update(dt, light = 1) {
    brightness += (light - brightness) * (1 - Math.exp(-2 * dt))
    for (const p of puffs) {
      if (!p.sprite.visible) continue
      p.age += dt
      const u = p.age / p.life
      if (u >= 1) {
        p.sprite.visible = false
        continue
      }
      const drag = Math.exp(-3 * dt)
      p.vx *= drag
      p.vz *= drag
      p.vy *= Math.exp(-2 * dt)
      p.sprite.position.x += p.vx * dt
      p.sprite.position.y += p.vy * dt
      p.sprite.position.z += p.vz * dt
      const s = p.size * (0.6 + u * 1.4)
      p.sprite.scale.set(s, s, 1)
      p.sprite.material.opacity = 0.42 * (1 - u) * (1 - u) * Math.min(1, u * 8)
      p.sprite.material.color.copy(tint).multiplyScalar(brightness)
    }
  }

  return { emit, update }
}
