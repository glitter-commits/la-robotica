function pushOutOfBox(x, z, radius, box) {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX))
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ))
  let dx = x - closestX
  let dz = z - closestZ
  const distanceSq = dx * dx + dz * dz
  if (distanceSq >= radius * radius) return { x, z }

  if (distanceSq === 0) {
    const left = x - box.minX
    const right = box.maxX - x
    const near = z - box.minZ
    const far = box.maxZ - z
    const min = Math.min(left, right, near, far)
    if (min === left) return { x: box.minX - radius, z }
    if (min === right) return { x: box.maxX + radius, z }
    if (min === near) return { x, z: box.minZ - radius }
    return { x, z: box.maxZ + radius }
  }

  const distance = Math.sqrt(distanceSq)
  const push = (radius - distance) / distance
  return { x: x + dx * push, z: z + dz * push }
}

export function moveWithCollision(x, z, radius, boxes, circles, limit) {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const box of boxes) {
      const next = pushOutOfBox(x, z, radius, box)
      x = next.x
      z = next.z
    }
    for (const circle of circles) {
      const dx = x - circle.x
      const dz = z - circle.z
      const min = radius + circle.radius
      const distanceSq = dx * dx + dz * dz
      if (distanceSq === 0) {
        x += min
        continue
      }
      if (distanceSq >= min * min) continue
      const distance = Math.sqrt(distanceSq)
      const push = (min - distance) / distance
      x += dx * push
      z += dz * push
    }
  }

  return {
    x: Math.max(-limit, Math.min(limit, x)),
    z: Math.max(-limit, Math.min(limit, z)),
  }
}

export function cameraBlocked(x, y, z, boxes) {
  return boxes.some(
    (box) =>
      y < box.h + 0.35 &&
      x > box.minX - 0.35 &&
      x < box.maxX + 0.35 &&
      z > box.minZ - 0.35 &&
      z < box.maxZ + 0.35,
  )
}
