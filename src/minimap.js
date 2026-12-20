import { buildings } from './places.js'
import { CREEK, LANE, LOOP, housePlot, HOUSE_COUNT } from './lane-layout.js'

// Shows the village and Lantern Loop together: x from about -38 (west) to 80 (east).
const MAP_CENTRE_X = 21
const MAP_HALF = 60

export function createMinimap(canvas, people) {
  const ctx = canvas.getContext('2d')
  const size = canvas.width
  const scale = size / (MAP_HALF * 2)

  function toMap(x, z) {
    return [size / 2 + (x - MAP_CENTRE_X) * scale, size / 2 - z * scale]
  }

  function draw(px, pz, yaw, nearId) {
    ctx.clearRect(0, 0, size, size)
    ctx.fillStyle = '#1a1028'
    ctx.fillRect(0, 0, size, size)
    ctx.strokeStyle = '#6a5480'
    ctx.lineWidth = 2
    ctx.beginPath()
    const [cx, cy] = toMap(0, 0)
    ctx.arc(cx, cy, 8 * scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#46325e'
    ctx.beginPath()
    ctx.arc(cx, cy, 15.5 * scale, 0, Math.PI * 2)
    ctx.stroke()
    // Creek, Gum-Tree Lantern Lane and Lantern Loop with its 20 homes.
    const [creekX0, creekY0] = toMap(CREEK.x0, CREEK.z1)
    const [creekX1, creekY1] = toMap(CREEK.x1, CREEK.z0)
    ctx.fillStyle = '#2c4a6a'
    ctx.fillRect(creekX0, creekY0, Math.max(1.5, creekX1 - creekX0), creekY1 - creekY0)
    ctx.strokeStyle = '#8a7a68'
    ctx.lineWidth = 2
    ctx.beginPath()
    LANE.points.forEach(([x, z], i) => {
      const [lx, ly] = toMap(x, z)
      if (i === 0) ctx.moveTo(lx, ly)
      else ctx.lineTo(lx, ly)
    })
    ctx.stroke()
    const [loopX, loopY] = toMap(LOOP.x, LOOP.z)
    ctx.beginPath()
    ctx.ellipse(loopX, loopY, LOOP.a * scale, LOOP.b * scale, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#3a284c'
    for (let n = 1; n <= HOUSE_COUNT; n += 1) {
      const plot = housePlot(n)
      const [hx, hy] = toMap(plot.x, plot.z)
      ctx.fillRect(hx - 1.6 * scale, hy - 1.6 * scale, 3.2 * scale, 3.2 * scale)
    }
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
