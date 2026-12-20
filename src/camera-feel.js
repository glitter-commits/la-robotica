// Camera feel on top of the follow camera: the view widens and pulls back a little
// while Nova runs, and eases into a cosy two-shot of Nova and whoever she's talking to.
// Call restore() before follow.update() and apply() after it, so the follow camera's own
// smoothing always works from its own position, never from ours.

import { Vector3 } from 'three'
import { cameraBlocked } from './collision.js'

const BASE_FOV = 46
const RUN_FOV = 52
const TALK_FOV = 41
const RUN_PULL = 1.15

const base = new Vector3()
const look = new Vector3()
const mid = new Vector3()
const side = new Vector3()
const shot = new Vector3()
const away = new Vector3()

const approach = (current, target, rate, dt) => current + (target - current) * (1 - Math.exp(-rate * dt))

export function createCameraFeel(camera) {
  let saved = false
  let run = 0
  let talk = 0
  let sideSign = 1
  let lastPartner = null

  function restore() {
    if (saved) camera.position.copy(base)
  }

  function clearShot(x, y, z, obstacles) {
    return !cameraBlocked(x, y, z, obstacles)
  }

  // ctx: { running, player: {x,z}, partner: {x,z} | null, obstacles }
  function apply(dt, ctx) {
    base.copy(camera.position)
    saved = true
    run = approach(run, ctx.running ? 1 : 0, ctx.running ? 2.2 : 3, dt)
    talk = approach(talk, ctx.partner ? 1 : 0, ctx.partner ? 2.4 : 3.2, dt)

    look.set(ctx.player.x, 1.4, ctx.player.z)
    // Pull back along the view line while running.
    if (run > 0.001) {
      away.copy(camera.position).sub(look).normalize()
      camera.position.addScaledVector(away, RUN_PULL * run)
    }

    if (talk > 0.001 && (ctx.partner || lastPartner)) {
      const partner = ctx.partner ?? lastPartner
      lastPartner = partner
      mid.set((ctx.player.x + partner.x) / 2, 1.55, (ctx.player.z + partner.z) / 2)
      const dx = partner.x - ctx.player.x
      const dz = partner.z - ctx.player.z
      const gap = Math.max(0.6, Math.hypot(dx, dz))
      // Perpendicular to the line between them; pick the side the camera is already on.
      side.set(-dz / gap, 0, dx / gap)
      // Stay on the follow camera's side of the pair (its line of sight is already clear),
      // just closer, a touch higher, and nudged sideways so both faces are in frame.
      away.set(base.x - mid.x, 0, base.z - mid.z)
      if (away.lengthSq() < 1e-4) away.set(-dx, 0, -dz)
      away.normalize()
      if (ctx.partner && talk < 0.05) sideSign = away.dot(side) >= 0 ? 1 : -1
      const distance = 3.3 + gap * 0.6
      let placed = false
      for (const reach of [1, 0.82, 0.66]) {
        const d = distance * reach
        shot.set(
          mid.x + (away.x + side.x * sideSign * 0.55) * d,
          2.35,
          mid.z + (away.z + side.z * sideSign * 0.55) * d,
        )
        if (clearShot(shot.x, shot.y, shot.z, ctx.obstacles ?? [])) {
          placed = true
          break
        }
      }
      if (placed) {
        const w = talk * talk * (3 - 2 * talk)
        camera.position.lerp(shot, w * 0.9)
        look.lerp(mid, w)
      }
    } else if (talk <= 0.001) {
      lastPartner = null
    }

    const fov = BASE_FOV + (RUN_FOV - BASE_FOV) * run + (TALK_FOV - BASE_FOV) * talk
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.lookAt(look)
  }

  // For when another camera mode takes over (e.g. a held shot): forget our offset.
  function reset() {
    saved = false
    run = 0
    talk = 0
    lastPartner = null
    if (camera.fov !== BASE_FOV) {
      camera.fov = BASE_FOV
      camera.updateProjectionMatrix()
    }
  }

  return {
    restore,
    apply,
    reset,
    get talking() {
      return talk
    },
  }
}
