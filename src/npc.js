import {
  AnimationMixer,
  CircleGeometry,
  Group,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three'
import { moveWithCollision } from './collision.js'
import { gaitFor } from './gait.js'
import { tickGesture } from './gestures.js'
import { createLife } from './life.js'
import { makeLabel } from './labels.js'
import { routeBetween } from './lane-layout.js'
import { WORLD_LIMIT } from './places.js'
import { createPlaceholder } from './residents.js'
import { calmSkirtSprings, poseRelaxedArms, relaxHorizontalArms, settleSprings, stepVrm } from './vrm-pose.js'

const discGeo = new CircleGeometry(0.42, 14)
const discMat = new MeshBasicMaterial({
  color: 0x07040c,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
})

function clipKey(name) {
  const lower = name.toLowerCase()
  if (lower === 'idle' || lower.endsWith('idle')) return 'idle'
  if (lower === 'walk' || lower.endsWith('walk')) return 'walk'
  return lower
}

function turnToward(current, target, rate, dt) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + delta * (1 - Math.exp(-rate * dt))
}

export function createNpc(scene, resident, loaded) {
  const root = new Group()
  const bob = new Group()
  root.add(bob)

  let prop = null
  let mixer = null
  let vrm = null
  let life = null
  const actions = new Map()

  if (loaded) {
    bob.add(loaded.scene)
    vrm = loaded.vrm
    if (vrm) calmSkirtSprings(vrm)
    else if (!loaded.animations?.length) relaxHorizontalArms(loaded.scene)
    const label = makeLabel(resident.name, 1.45)
    label.position.y = loaded.hover ? 1.9 : 2.2
    root.add(label)
  } else {
    const made = createPlaceholder(resident)
    bob.add(made.group)
    prop = made.prop
  }

  const disc = new Mesh(discGeo, discMat)
  disc.rotation.x = -Math.PI / 2
  disc.position.y = 0.02
  root.add(disc)
  root.position.set(resident.position[0], 0, resident.position[2])
  root.rotation.y = resident.facing
  scene.add(root)
  if (vrm) {
    poseRelaxedArms(vrm, 0)
    settleSprings(vrm)
  }

  let points = [
    new Vector3(resident.position[0], 0, resident.position[2]),
    ...resident.wander.map(([x, z]) => new Vector3(x, 0, z)),
  ]
  let mode = 'work'
  let timer = 1.5 + Math.random() * 4
  let walkTime = 0
  let index = 0
  let clip = 'idle'
  let time = Math.random() * 4
  let waving = false
  let waveDelay = -1
  let block = ''
  let routineKey = ''
  // Waypoints still to walk before the goal (lane, footbridge, ring road) on long walks.
  let route = []
  let goInside = false
  let inside = false
  let doorTimer = 0
  // Unsticking: when a wall stops progress, side-step along it for a moment.
  let stuckTime = 0
  let detourTime = 0
  let detourSide = 1
  let activity = resident.job
  let allowWander = true
  let goalFacing = resident.facing
  let settleFacing = resident.facing
  const goal = new Vector3(resident.position[0], 0, resident.position[2])
  const circle = { x: root.position.x, z: root.position.z, radius: 0.42 }

  let placeholder = !loaded
  let hoverModel = Boolean(loaded?.hover)

  function bindMixer(model) {
    actions.clear()
    if (mixer) mixer.stopAllAction()
    mixer = null
    if (!model.animations?.length) return
    mixer = new AnimationMixer(model.scene)
    for (const clip of model.animations) {
      const action = mixer.clipAction(clip)
      action.setLoop(LoopRepeat, Infinity)
      actions.set(clipKey(clip.name), action)
    }
    const idle = actions.get('idle')
    if (idle) {
      // Start everyone at a different point in the loop so the town is not breathing in unison.
      idle.time = Math.random() * idle.getClip().duration
      idle.play()
    }
    mixer.addEventListener('finished', (event) => {
      if (event.action !== actions.get('wave')) return
      waving = false
      const nextName = mode === 'walk' && actions.has('walk') ? 'walk' : 'idle'
      play(nextName, true)
    })
  }

  if (loaded) bindMixer(loaded)
  life = createLife(loaded && !loaded.vrm ? loaded.scene : null, root, bob, resident.id)
  // Each resident has their own stroll speed, bob, sway and cadence (src/gait.js).
  let gait = gaitFor(resident.id, life.personality)
  let curSpeed = 0
  let stridePhase = Math.random() * Math.PI * 2
  let pauseTime = 0
  let heading = root.rotation.y
  // Little social beats: noticing you walk up, chatting with a neighbour nearby.
  let noticeCooldown = 4 + Math.random() * 6
  let chatWith = null
  let chatTime = 0
  let chatCooldown = 8 + Math.random() * 20
  let busyNeighbour = null

  function adoptModel(model) {
    if (!placeholder || !model?.scene) return false
    placeholder = false
    hoverModel = Boolean(model.hover)
    while (bob.children.length) bob.remove(bob.children[0])
    bob.add(model.scene)
    prop = null
    vrm = model.vrm ?? null
    if (vrm) calmSkirtSprings(vrm)
    else if (!model.animations?.length) relaxHorizontalArms(model.scene)
    bindMixer(model)
    life = createLife(model.vrm ? null : model.scene, root, bob, resident.id)
    gait = gaitFor(resident.id, life.personality)
    const label = makeLabel(resident.name, 1.45)
    label.position.y = model.hover ? 1.9 : 2.2
    root.add(label)
    if (vrm) {
      poseRelaxedArms(vrm, 0)
      settleSprings(vrm)
    }
    return true
  }

  function play(name, force = false) {
    if (waving && !force) return
    const next = actions.get(name)
    if (!next || clip === name) return
    const previous = actions.get(clip)
    next.setLoop(LoopRepeat, Infinity)
    next.reset()
    const tempo = life?.personality.tempo ?? 1
    next.timeScale = name === 'walk' ? Math.max(0.45, curSpeed / 1.15) : 0.85 + tempo * 0.15
    if (name === 'idle') next.time = Math.random() * next.getClip().duration
    // A longer cross-fade keeps starts and stops from snapping.
    next.fadeIn(0.4).play()
    if (previous && previous !== next) previous.fadeOut(0.4)
    clip = name
  }

  // Turn to face whoever greeted them, then wave in their own style.
  let attention = 0
  let attentionTarget = null
  function wave(target, style) {
    if (target) {
      chatWith = null
      attentionTarget = { x: target.x, z: target.z }
      attention = 3.2
      if (mode === 'walk') {
        mode = 'work'
        timer = 5
      } else timer = Math.max(timer, 4)
    }
    if (style && life) {
      life.startWave(style)
      return
    }
    if (life && (life.rigged || !mixer)) {
      waveDelay = 0.35
      return
    }
    const action = actions.get('wave')
    if (!action) return
    waving = true
    action.setLoop(LoopOnce, 1)
    action.clampWhenFinished = true
    const previous = actions.get(clip)
    action.reset().fadeIn(0.15).play()
    if (previous && previous !== action) previous.fadeOut(0.15)
    clip = 'wave'
  }

  function walkToward(dt, target, obstacles, player, arriveFacing) {
    const dx = target.x - root.position.x
    const dz = target.z - root.position.z
    const distance = Math.hypot(dx, dz)
    walkTime += dt
    if (route.length && target === route[0] && (distance < 0.6 || walkTime > 60)) {
      // Waypoint reached: carry on to the next one without stopping.
      route.shift()
      walkTime = 0
      return
    }
    if (distance < 0.28 || walkTime > (route.length ? 30 : 18)) {
      if (goInside && target === goal) doorTimer = 0.9
      mode = 'work'
      timer = allowWander ? 4 + Math.random() * 5 : 999
      settleFacing = arriveFacing
      return
    }
    // Ease in from a standstill, slow down on arrival, and now and then stop to look around.
    if (pauseTime > 0) pauseTime -= dt
    else if (!route.length && walkTime > 2.5 && distance > 2 && Math.random() < gait.dawdle * dt) pauseTime = 1 + Math.random() * 1.6
    // Long walks across town (home to the Loop and back) are brisk, so they fit the town clock.
    const brisk = route.length ? 1.5 : 1
    const wanted = pauseTime > 0 ? 0 : brisk * gait.speed * Math.max(0.35, Math.min(1, distance / 1.1))
    curSpeed = rampSpeed(curSpeed, wanted, dt)
    const step = Math.min(curSpeed * dt, distance)
    const avoid = player ? [player] : []
    let dirX = dx / distance
    let dirZ = dz / distance
    if (detourTime > 0) {
      detourTime -= dt
      // Mostly sideways, a little forward, so they slide round the corner of a building.
      const sx = -dirZ * detourSide
      const sz = dirX * detourSide
      dirX = sx * 0.9 + dirX * 0.3
      dirZ = sz * 0.9 + dirZ * 0.3
    }
    const fromX = root.position.x
    const fromZ = root.position.z
    const next = moveWithCollision(
      fromX + dirX * step,
      fromZ + dirZ * step,
      0.32,
      obstacles,
      avoid,
      WORLD_LIMIT,
    )
    root.position.x = next.x
    root.position.z = next.z
    const moved = Math.hypot(next.x - fromX, next.z - fromZ)
    if (step > 0.004 && moved < step * 0.35) stuckTime += dt
    else stuckTime = Math.max(0, stuckTime - dt * 0.5)
    if (stuckTime > 0.5 && detourTime <= 0) {
      stuckTime = 0
      detourTime = 1.1 + Math.random() * 0.6
      detourSide = Math.random() < 0.6 ? detourSide : -detourSide
    }
    // Ease into turns instead of snapping to the new heading.
    heading = Math.atan2(dx, dz)
    root.rotation.y = turnToward(root.rotation.y, heading, gait.turn, dt)
  }

  function rampSpeed(current, wanted, dt) {
    const up = gait.accel * dt
    const down = gait.accel * 1.5 * dt
    return current + Math.max(-down, Math.min(up, wanted - current))
  }

  // Look at a neighbour close by; sometimes stop and chat with one for a few seconds.
  function socialise(dt, neighbours, player) {
    busyNeighbour = null
    let best = null
    let bestDistance = 3.4
    for (const other of neighbours) {
      if (other === api) continue
      const d = Math.hypot(other.x - root.position.x, other.z - root.position.z)
      if (d < bestDistance) {
        best = other
        bestDistance = d
      }
    }
    busyNeighbour = best
    chatCooldown -= dt
    if (chatWith) {
      chatTime -= dt
      const d = Math.hypot(chatWith.x - root.position.x, chatWith.z - root.position.z)
      if (chatTime <= 0 || d > 3.6 || mode === 'walk') {
        chatWith = null
        chatCooldown = 18 + Math.random() * 30
      }
    } else if (best && mode === 'work' && allowWander && chatCooldown <= 0 && bestDistance < 2.8 && !best.walking) {
      chatWith = best
      chatTime = 4 + Math.random() * 5
      timer = Math.max(timer, chatTime + 0.5)
      if (Math.random() < 0.5) life?.startWave('nod')
    }
    // Notice you walking up: a turn of the body and, for the curious, a little nod.
    noticeCooldown -= dt
    if (player && mode === 'work' && allowWander && noticeCooldown <= 0 && attention <= 0) {
      const d = Math.hypot(player.x - root.position.x, player.z - root.position.z)
      if (d < 3.1) {
        noticeCooldown = 30 + Math.random() * 25
        const curiosity = life?.personality.curiosity ?? 0.7
        if (Math.random() < curiosity) {
          attentionTarget = { x: player.x, z: player.z }
          attention = 1.4 + curiosity
          chatWith = null
          if (curiosity > 0.72 && !life?.waving) life?.startWave('nod')
        }
      }
    }
  }

  function update(dt, obstacles, player, routine, neighbours = []) {
    time += dt
    socialise(dt, neighbours, player)
    const nextKey = routine ? routine.key ?? routine.block : routineKey
    if (routine && nextKey !== routineKey) {
      routineKey = nextKey
      block = routine.block
      goInside = Boolean(routine.inside)
      doorTimer = 0
      if (inside) {
        // Out the front door again.
        inside = false
        root.visible = true
        circle.radius = 0.42
      }
      activity = routine.activity
      allowWander = routine.status !== 'sleeping'
      goal.set(routine.x, 0, routine.z)
      goalFacing = routine.facing
      const sideX = Math.cos(goalFacing)
      const sideZ = -Math.sin(goalFacing)
      points = [
        goal,
        new Vector3(routine.x + sideX * 1.25, 0, routine.z + sideZ * 1.25),
        new Vector3(routine.x - sideZ * 1.1, 0, routine.z + sideX * 1.1),
      ]
      index = 0
      mode = 'walk'
      walkTime = 0
      route = routeBetween({ x: root.position.x, z: root.position.z }, goal).slice(0, -1)
    }
    if (inside) return
    if (doorTimer > 0) {
      // Pause on the doorstep, then head in for the night.
      doorTimer -= dt
      if (doorTimer <= 0) {
        inside = true
        root.visible = false
        circle.radius = 0
        return
      }
    }
    timer -= dt
    const working = mode === 'work'
    if (working && allowWander && timer <= 0) {
      mode = 'walk'
      walkTime = 0
      index = (index + 1) % points.length
    }

    if (!working && route.length) {
      walkToward(dt, route[0], obstacles, player, goalFacing)
    } else if (!working) {
      const local = index === 0 || !allowWander ? goal : points[index]
      const arrive = index === 0 || !allowWander ? goalFacing : resident.facing
      walkToward(dt, local, obstacles, player, arrive)
    }

    if (mode === 'work') {
      curSpeed = rampSpeed(curSpeed, 0, dt)
      if (attention > 0 && attentionTarget) {
        attention -= dt
        const face = Math.atan2(attentionTarget.x - root.position.x, attentionTarget.z - root.position.z)
        root.rotation.y = turnToward(root.rotation.y, face, 5, dt)
      } else if (chatWith) {
        // Turn most of the way toward the neighbour, like two people chatting over a fence.
        const face = Math.atan2(chatWith.x - root.position.x, chatWith.z - root.position.z)
        const delta = Math.atan2(Math.sin(face - settleFacing), Math.cos(face - settleFacing))
        root.rotation.y = turnToward(root.rotation.y, settleFacing + delta * 0.75, 3, dt)
      } else {
        root.rotation.y = turnToward(root.rotation.y, settleFacing, 3, dt)
      }
    }
    if (waveDelay >= 0) {
      waveDelay -= dt
      if (waveDelay < 0) life?.startWave()
    }

    const lifeOwnsBob = life && !life.rigged
    if (!lifeOwnsBob) bob.position.y = mixer ? 0 : Math.sin(time * (working ? 2 : 7)) * (working ? 0.025 : 0.045)
    tickGesture(resident.gesture, prop, time, mode === 'work')
    const striding = mode === 'walk' ? curSpeed > 0.12 : curSpeed > 0.3
    if (mixer) {
      play(striding && actions.has('walk') ? 'walk' : 'idle')
      const walkAction = actions.get('walk')
      if (clip === 'walk' && walkAction) walkAction.timeScale = Math.max(0.45, curSpeed / 1.15)
      mixer.update(dt)
    }
    // Stride phase: locked to the walk clip when there is one so the sway lands on the footfalls.
    const walkAction = actions.get('walk')
    if (clip === 'walk' && walkAction) stridePhase = (walkAction.time / walkAction.getClip().duration) * Math.PI * 2
    else stridePhase += Math.PI * gait.cadence * (curSpeed / gait.speed) * dt
    if (vrm) stepVrm(vrm, dt, time)
    const strideAmount = Math.min(1, curSpeed / gait.speed)
    life?.update(dt, {
      player,
      walking: striding,
      attentive: attention > 0,
      sleepy: routine?.status === 'sleeping',
      night: block === 'night',
      dark: block === 'night' || block === 'evening',
      block,
      lookAt: chatWith ?? busyNeighbour,
      chatting: Boolean(chatWith),
      gait: strideAmount > 0.01 ? {
        phase: stridePhase,
        amount: strideAmount * strideAmount * (3 - 2 * strideAmount),
        hipSway: gait.hipSway,
        counter: gait.counter,
        bob: gait.bob,
        steady: gait.steady,
      } : null,
    })
    if (lifeOwnsBob && !mixer) {
      // Bodies without a walk clip: a step bob in time with their own cadence.
      bob.position.y += working && curSpeed < 0.1
        ? Math.sin(time * 2) * 0.025
        : Math.abs(Math.sin(stridePhase)) * (gait.bob * 2.2 + 0.01) * strideAmount
    }
    circle.x = root.position.x
    circle.z = root.position.z
  }

  const api = {
    resident,
    circle,
    wave,
    adoptModel,
    update,
    root,
    get inside() {
      return inside
    },
    get walking() {
      return mode === 'walk'
    },
    get speed() {
      return curSpeed
    },
    get chatting() {
      return chatWith
    },
    get quirk() {
      return life?.quirk ?? null
    },
    get hover() {
      return Boolean(hoverModel)
    },
    get activity() {
      return activity
    },
    get x() {
      return root.position.x
    },
    get z() {
      return root.position.z
    },
  }
  return api
}
