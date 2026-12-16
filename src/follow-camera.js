import { MathUtils, Vector3 } from 'three'
import { cameraBlocked } from './collision.js'

const lookAt = new Vector3()
const desired = new Vector3()

export function createFollowCamera(camera) {
  const state = {
    yaw: 0,
    placed: false,
  }

  function update(dt, target, facingYaw, obstacles) {
    const follow = 1 - Math.exp(-2.4 * dt)
    if (!state.placed) {
      state.yaw = facingYaw
      state.placed = true
    } else {
      const delta = Math.atan2(Math.sin(facingYaw - state.yaw), Math.cos(facingYaw - state.yaw))
      state.yaw += delta * (1 - Math.exp(-2.6 * dt))
    }

    const distance = 6.8
    const height = 3.15
    desired.set(
      target.x - Math.sin(state.yaw) * distance,
      target.y + height,
      target.z - Math.cos(state.yaw) * distance,
    )

    lookAt.set(target.x, target.y + 1.4, target.z)
    let scale = 1
    for (let step = 0; step < 6; step += 1) {
      const x = MathUtils.lerp(lookAt.x, desired.x, scale)
      const y = MathUtils.lerp(lookAt.y, desired.y, scale)
      const z = MathUtils.lerp(lookAt.z, desired.z, scale)
      if (!cameraBlocked(x, y, z, obstacles)) break
      scale *= 0.72
    }
    desired.lerpVectors(lookAt, desired, scale)

    if (!camera.userData.ready) {
      camera.position.copy(desired)
      camera.userData.ready = true
    } else {
      camera.position.lerp(desired, follow)
    }
    camera.lookAt(lookAt)
  }

  return {
    get yaw() {
      return state.yaw
    },
    update,
  }
}
