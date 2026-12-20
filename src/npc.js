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
import { tickGesture } from './gestures.js'
import { createLife } from './life.js'
import { makeLabel } from './labels.js'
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
  let activity = resident.job
  let allowWander = true
  let goalFacing = resident.facing
  let settleFacing = resident.facing
  const goal = new Vector3(resident.position[0], 0, resident.position[2])
  const circle = { x: root.position.x, z: root.position.z, radius: 0.42 }

  let placeholder = !loaded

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
  const speed = 1.15 * (0.85 + life.personality.energy * 0.3)

  function adoptModel(model) {
    if (!placeholder || !model?.scene) return false
    placeholder = false
    while (bob.children.length) bob.remove(bob.children[0])
    bob.add(model.scene)
    prop = null
    vrm = model.vrm ?? null
    if (vrm) calmSkirtSprings(vrm)
    else if (!model.animations?.length) relaxHorizontalArms(model.scene)
    bindMixer(model)
    life = createLife(model.vrm ? null : model.scene, root, bob, resident.id)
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
    next.timeScale = name === 'walk' ? speed / 1.15 : 0.85 + tempo * 0.15
    if (name === 'idle') next.time = Math.random() * next.getClip().duration
    // A longer cross-fade keeps starts and stops from snapping.
    next.fadeIn(0.4).play()
    if (previous && previous !== next) previous.fadeOut(0.4)
    clip = name
  }

  // Turn to face whoever greeted them, then wave in their own style.
  let attention = 0
  let attentionTarget = null
  function wave(target) {
    if (target) {
      attentionTarget = { x: target.x, z: target.z }
      attention = 3.2
      if (mode === 'walk') {
        mode = 'work'
        timer = 5
      } else timer = Math.max(timer, 4)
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
    if (distance < 0.28 || walkTime > 18) {
      mode = 'work'
      timer = allowWander ? 4 + Math.random() * 5 : 999
      settleFacing = arriveFacing
      return
    }
    const step = Math.min(speed * dt, distance)
    const avoid = player ? [player] : []
    const next = moveWithCollision(
      root.position.x + (dx / distance) * step,
      root.position.z + (dz / distance) * step,
      0.32,
      obstacles,
      avoid,
      WORLD_LIMIT,
    )
    root.position.x = next.x
    root.position.z = next.z
    // Ease into turns instead of snapping to the new heading.
    root.rotation.y = turnToward(root.rotation.y, Math.atan2(dx, dz), 8, dt)
  }

  function update(dt, obstacles, player, routine) {
    time += dt
    if (routine && routine.block !== block) {
      block = routine.block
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
    }
    timer -= dt
    const working = mode === 'work'
    if (working && allowWander && timer <= 0) {
      mode = 'walk'
      walkTime = 0
      index = (index + 1) % points.length
    }

    if (!working) {
      const local = index === 0 || !allowWander ? goal : points[index]
      const arrive = index === 0 || !allowWander ? goalFacing : resident.facing
      walkToward(dt, local, obstacles, player, arrive)
    }

    if (mode === 'work') {
      if (attention > 0 && attentionTarget) {
        attention -= dt
        const face = Math.atan2(attentionTarget.x - root.position.x, attentionTarget.z - root.position.z)
        root.rotation.y = turnToward(root.rotation.y, face, 5, dt)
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
    if (mixer) {
      play(mode === 'walk' && actions.has('walk') ? 'walk' : 'idle')
      mixer.update(dt)
    }
    if (vrm) stepVrm(vrm, dt, time)
    life?.update(dt, {
      player,
      walking: mode === 'walk',
      attentive: attention > 0,
      sleepy: routine?.status === 'sleeping',
      night: block === 'night',
    })
    if (lifeOwnsBob && !mixer) bob.position.y += Math.sin(time * (working ? 2 : 7)) * (working ? 0.025 : 0.045)
    circle.x = root.position.x
    circle.z = root.position.z
  }

  return {
    resident,
    circle,
    wave,
    adoptModel,
    update,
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
}
