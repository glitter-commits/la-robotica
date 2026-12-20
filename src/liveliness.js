// Glue for the lifelike layer, so main.js only needs a few calls:
// floating bubbles over residents, Nova's footstep dust, run/talk camera feel,
// and Nova turning to face whoever she is talking to.

import { createBubbles } from './bubbles.js'
import { createCameraFeel } from './camera-feel.js'
import { createDust } from './dust.js'

const TALK_SECONDS = 6.5
const FRAME_RANGE = 6
const BUBBLE_RANGE = 22

function idOrder(a, b) {
  return a.resident.id < b.resident.id
}

export function createLiveliness({ scene, camera, player, npcs }) {
  const bubbles = createBubbles()
  const dust = createDust(scene)
  const feel = createCameraFeel(camera)
  const wants = new Map()
  let speaker = null
  let talkTime = 0
  let time = 0
  let lastStep = 0
  let lastSpeed = 0
  let held = false

  function talk(npc) {
    speaker = npc
    talkTime = TALK_SECONDS
  }

  function playerPos() {
    return player.group.position
  }

  function partner() {
    if (!speaker || talkTime <= 0) return null
    const p = playerPos()
    if (Math.hypot(speaker.x - p.x, speaker.z - p.z) > FRAME_RANGE) return null
    // Walking off ends the moment.
    if (player.speed > 0.6 && talkTime < TALK_SECONDS - 0.6) return null
    return speaker
  }

  // ctx: { near, block, dark }
  function update(dt, ctx) {
    time += dt
    if (talkTime > 0) talkTime -= dt
    const p = playerPos()
    const close = partner()

    // Nova turns to face whoever she is chatting with, unless she's walking.
    if (close && player.speed < 0.3) {
      const want = Math.atan2(close.x - p.x, close.z - p.z)
      const delta = Math.atan2(Math.sin(want - player.yaw), Math.cos(want - player.yaw))
      if (Math.abs(delta) > 0.02) player.face(player.yaw + delta * (1 - Math.exp(-6 * dt)))
    }

    // Bubbles.
    wants.clear()
    for (const npc of npcs) {
      const distance = Math.hypot(npc.x - p.x, npc.z - p.z)
      let kind = null
      if (npc.inside) kind = null
      else if (npc === speaker && talkTime > 0) kind = 'talk'
      else if (distance > BUBBLE_RANGE) kind = null
      else if (npc === ctx.near) kind = 'think'
      else if (npc.chatting) {
        // Two neighbours take turns: one bubble at a time, swapping every couple of seconds.
        const first = idOrder(npc, npc.chatting)
        const turn = Math.floor(time / 2.2) % 2 === 0
        kind = first === turn ? 'chat' : null
      } else if (npc.quirk === 'phone') kind = 'phone'
      else if (npc.quirk === 'sky') kind = 'star'
      wants.set(npc, kind)
    }
    bubbles.update(dt, wants, time)

    // Dust on each footstep, more when running, a burst when skidding to a stop.
    const step = Math.floor(player.stepPhase)
    if (step !== lastStep && player.speed > 0.9) {
      const sin = Math.sin(player.yaw)
      const cos = Math.cos(player.yaw)
      dust.emit(p.x - sin * 0.1, p.z - cos * 0.1, player.running ? 1.3 : 0.6, sin, cos)
    }
    if (lastSpeed > 3 && player.speed < 1.2) dust.emit(p.x, p.z, 1.6, Math.sin(player.yaw), Math.cos(player.yaw))
    lastStep = step
    lastSpeed = player.speed
    dust.update(dt, ctx.dark ? 0.35 : ctx.block === 'evening' ? 0.65 : 1)
  }

  function beforeCamera(cameraHeld) {
    if (cameraHeld) {
      if (!held) feel.reset()
      held = true
      return
    }
    held = false
    feel.restore()
  }

  function afterCamera(dt, obstacles) {
    if (held) return
    feel.apply(dt, {
      running: player.running,
      player: playerPos(),
      partner: partner(),
      obstacles,
    })
  }

  return { talk, update, beforeCamera, afterCamera }
}
