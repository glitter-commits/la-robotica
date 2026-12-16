import { WORLD_LIMIT, buildings } from './places.js'

export function createMinimap(canvas, people) {
  const ctx = canvas.getContext('2d')
  const size = canvas.width
  const scale = size / (WORLD_LIMIT * 2.15)

  function toMap(x, z) {
    return [size / 2 + x * scale, size / 2 - z * scale]
  }

  function draw(px, pz, yaw, nearId) {
    ctx.clearRect(0, 0, size, size)
    ctx.fillStyle = '#1a1028'
    ctx.fillRect(0, 0, size, size)
    ctx.strokeStyle = '#6a5480'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, 8 * scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#46325e'
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, 15.5 * scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#3a284c'
    for (const building of buildings) {
      const [mx, my] = toMap(building.x, building.z)
      ctx.fillRect(
        mx - (building.w * scale) / 2,
        my - (building.d * scale) / 2,
        building.w * scale,
        building.d * scale,
      )
    }
    ctx.fillStyle = '#ecc472'
    ctx.font = '12px Georgia, serif'
    ctx.fillText('N', size / 2 - 4, 14)

    for (const person of people) {
      const [mx, my] = toMap(person.position[0], person.position[2])
      ctx.beginPath()
      ctx.fillStyle = person.id === nearId ? '#fff6d8' : '#ecc472'
      ctx.arc(mx, my, person.id === nearId ? 4 : 2.6, 0, Math.PI * 2)
      ctx.fill()
    }

    const [mx, my] = toMap(px, pz)
    ctx.save()
    ctx.translate(mx, my)
    ctx.rotate(yaw)
    ctx.fillStyle = '#f3effa'
    ctx.beginPath()
    ctx.moveTo(0, -7)
    ctx.lineTo(4.5, 5)
    ctx.lineTo(-4.5, 5)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  return { draw }
}
