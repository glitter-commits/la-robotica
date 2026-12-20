// Glide the camera to look at a resident (from Homes or the Feed), then glide back to Nova.
// It blends on top of whatever the follow camera did this frame, so it never fights it:
// weight 0 = normal follow view, weight 1 = the inspect shot.
import { MathUtils, Vector3 } from 'three'
import { cameraBlocked } from '../collision.js'

const followPos = new Vector3()
const followLook = new Vector3()
const shotPos = new Vector3()
const shotLook = new Vector3()
const look = new Vector3()
const target = new Vector3()

const ease = (x) => x * x * (3 - 2 * x)

export function createCameraGlide(camera) {
  let getTarget = null
  let weight = 0
  let goal = 0
  let side = new Vector3(0, 0, 1)
  let label = ''
  let shot = { distance: 4.4, lookY: 1.25, lift: 1.1 }
  const smoothPos = new Vector3()
  const smoothLook = new Vector3()
  let fresh = true
  const listeners = new Set()

  function emit() {
    for (const listener of listeners) listener(goal === 1 ? label : null)
  }

  // getter returns { x, z } (live, so the camera follows someone who is walking).
  // opts: { distance, lookY, lift } for a wider shot (a house), and { side: {x, z} } to frame it from the front.
  function focus(getter, name = '', opts = {}) {
    const point = getter()
    if (!point) return false
    getTarget = getter
    label = name
    // Come in from the side the camera is already on, so the move feels like a glide, not a cut.
    shot = { distance: opts.distance ?? 4.4, lookY: opts.lookY ?? 1.25, lift: opts.lift ?? 1.1 }
    if (opts.side) side.set(opts.side.x, 0, opts.side.z)
    else side.set(camera.position.x - point.x, 0, camera.position.z - point.z)
    if (side.lengthSq() < 0.01) side.set(0, 0, 1)
    side.normalize()
    if (goal === 0) fresh = true
    goal = 1
    emit()
    return true
  }

  function release() {
    if (goal === 0) return
    goal = 0
    emit()
  }

  // Call after the follow camera has placed the camera for this frame.
  function apply(dt, followTarget, obstacles) {
    const speed = goal > weight ? 1.6 : 2.2
    weight = goal > weight ? Math.min(goal, weight + dt * speed) : Math.max(goal, weight - dt * speed)
    if (weight <= 0 || !getTarget) {
      if (goal === 0) getTarget = null
      return false
    }
    const point = getTarget()
    if (point) target.set(point.x, 0, point.z)

    followPos.copy(camera.position)
    followLook.set(followTarget.x, followTarget.y + 1.4, followTarget.z)

    shotLook.set(target.x, shot.lookY, target.z)
    const distance = shot.distance
    let scale = 1
    for (let step = 0; step < 6; step += 1) {
      shotPos.set(target.x + side.x * distance * scale, 1.2 + shot.lift * scale, target.z + side.z * distance * scale)
      if (!obstacles || !cameraBlocked(shotPos.x, shotPos.y, shotPos.z, obstacles)) break
      scale *= 0.78
    }
    if (fresh) {
      smoothPos.copy(shotPos)
      smoothLook.copy(shotLook)
      fresh = false
    } else {
      const k = 1 - Math.exp(-5 * dt)
      smoothPos.lerp(shotPos, k)
      smoothLook.lerp(shotLook, k)
    }

    const w = ease(MathUtils.clamp(weight, 0, 1))
    camera.position.lerpVectors(followPos, smoothPos, w)
    look.lerpVectors(followLook, smoothLook, w)
    camera.lookAt(look)
    return true
  }

  return {
    focus,
    release,
    apply,
    get active() {
      return goal === 1
    },
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
