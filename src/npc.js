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
import { createLife, dampAngle, personalityFor, wrapAngle } from './life.js'
import lifeData from './data/resident-life.json'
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

// Where every resident stands this frame, so friends can glance at each other.
const positions = new Map()

const GREET_SECONDS = { nod: 1.5, bow: 1.9 }

function clipKey(name) {
  const lower = name.toLowerCase()
  if (lower === 'idle' || lower.endsWith('idle')) return 'idle'
  if (lower === 'walk' || lower.endsWith('walk')) return 'walk'
  return lower
}

export function createNpc(scene, resident, loaded) {
  const root = new Group()
  const bob = new Group()
  root.add(bob)

  let prop = null
  let mixer = null
  let vrm = null
  const actions = new Map()
  const personality = personalityFor(lifeData, resident.id)
  let life = null

  if (loaded) {
    bob.add(loaded.scene)
    vrm = loaded.vrm
    if (vrm) calmSkirtSprings(vrm)
    else if (!loaded.animations?.length) relaxHorizontalArms(loaded.scene)
    if (!vrm) life = createLife(loaded.scene, personality)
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
  let block = ''
  let activity = resident.job
  let allowWander = true
  let goalFacing = resident.facing
  let desiredYaw = resident.facing
  let greeting = null
  let lookFriend = null
  let friendTimer = 0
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
    // Nobody breathes in step with the whole town: start each idle at a random point
    // and run it a touch faster or slower to suit the resident.
    const idle = actions.get('idle')
    if (idle) {
      idle.timeScale = (0.88 + Math.random() * 0.16) * (0.85 + personality.energy * 0.15)
      idle.time = Math.random() * idle.getClip().duration
      idle.play()
    }
    const walk = actions.get('walk')
    if (walk) walk.timeScale = 0.95 + Math.random() * 0.1
  }

  if (loaded) bindMixer(loaded)

  function adoptModel(model) {
    if (!placeholder || !model?.scene) return false
    placeholder = false
    while (bob.children.length) bob.remove(bob.children[0])
    bob.add(model.scene)
    prop = null
    vrm = model.vrm ?? null
    if (vrm) calmSkirtSprings(vrm)
    else if (!model.animations?.length) relaxHorizontalArms(model.scene)
    life = vrm ? null : createLife(model.scene, personality)
    bindMixer(model)
    const label = makeLabel(resident.name, 1.45)
    label.position.y = model.hover ? 1.9 : 2.2
    root.add(label)
    if (vrm) {
      poseRelaxedArms(vrm, 0)
      settleSprings(vrm)
    }
    return true
  }

  function play(name, force = false, fade = 0.35) {
    if (waving && !force) return
    const next = actions.get(name)
    if (!next || clip === name) return
    const previous = actions.get(clip)
    // Keep the idle's own phase (so residents stay out of step), but re-enable it:
    // a finished fade-out leaves an action disabled, which shows the bind pose.
    if (name === 'idle') next.enabled = true
    else next.reset()
    next.setLoop(LoopRepeat, Infinity)
    next.setEffectiveWeight(1).fadeIn(fade).play()
    if (previous && previous !== next) previous.fadeOut(fade)
    clip = name
  }

  // Greet Nova in this resident's own style. Waves use the baked clip, softened:
  // a slower blend in, an early blend out (no snap back to idle), speed and size
  // from their energy, and a lean and head tilt layered on top in life.js.
  function wave() {
    const style = personality.greeting
    const action = actions.get('wave')
    const usesClip = action && (style === 'wave' || style === 'small-wave' || style === 'big-wave')
    const speed = style === 'big-wave' ? 1.1 : style === 'small-wave' ? 0.85 : 1
    const timeScale = speed * (0.85 + personality.energy * 0.15)
    const seconds = usesClip ? action.getClip().duration / timeScale : GREET_SECONDS[style] ?? 1.5
    greeting = { style, elapsed: 0, seconds }
    if (!usesClip) return
    waving = true
    action.setLoop(LoopOnce, 1)
    action.clampWhenFinished = true
    action.timeScale = timeScale
    const previous = actions.get(clip)
    action.reset().setEffectiveWeight(style === 'small-wave' ? 0.7 : 1).fadeIn(0.3).play()
    // A small wave lets some of the idle show through, so the arm stays lower.
    if (previous && previous !== action) {
      if (style === 'small-wave') previous.setEffectiveWeight(1)
      else previous.fadeOut(0.3)
    }
    clip = 'wave'
  }

  function finishWave() {
    if (!waving) return
    waving = false
    const action = actions.get('wave')
    const nextName = mode === 'walk' && actions.has('walk') ? 'walk' : 'idle'
    const next = actions.get(nextName)
    if (action) action.fadeOut(0.45)
    if (next) {
      if (next.isRunning() && next.getEffectiveWeight() > 0.01) {
        // A small wave kept the idle playing underneath, so just let it take over.
        next.stopFading().setEffectiveWeight(1)
      } else {
        next.setLoop(LoopRepeat, Infinity)
        next.reset().setEffectiveWeight(1).fadeIn(0.45).play()
      }
    }
    clip = nextName
  }

  function lookAngles(x, z) {
    const dx = x - root.position.x
    const dz = z - root.position.z
    const distance = Math.hypot(dx, dz)
    return { yaw: wrapAngle(Math.atan2(dx, dz) - root.rotation.y), distance }
  }

  function walkToward(dt, target, obstacles, player, arriveFacing) {
    const dx = target.x - root.position.x
    const dz = target.z - root.position.z
    const distance = Math.hypot(dx, dz)
    walkTime += dt
    if (distance < 0.28 || walkTime > 18) {
      mode = 'work'
      timer = allowWander ? 4 + Math.random() * 5 : 999
      desiredYaw = arriveFacing
      return
    }
    const step = Math.min(1.15 * dt, distance)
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
    desiredYaw = Math.atan2(dx, dz)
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

    // Stop and give Nova full attention while greeting.
    if (!working && !greeting) {
      const local = index === 0 || !allowWander ? goal : points[index]
      const arrive = index === 0 || !allowWander ? goalFacing : resident.facing
      walkToward(dt, local, obstacles, player, arrive)
    }

    bob.position.y = mixer ? 0 : Math.sin(time * (working ? 2 : 7)) * (working ? 0.025 : 0.045)
    tickGesture(resident.gesture, prop, time, mode === 'work')

    // Greeting timeline, and turning the whole body to face Nova while greeting.
    let greet = null
    if (greeting) {
      greeting.elapsed += dt
      const progress = Math.min(1, greeting.elapsed / greeting.seconds)
      greet = { style: greeting.style, progress }
      const wave = actions.get('wave')
      if (waving && wave && wave.time >= wave.getClip().duration - 0.45 * wave.timeScale) finishWave()
      if (progress >= 1) {
        finishWave()
        greeting = null
      }
    }
    const walkingNow = mode === 'walk' && !greeting
    let turnTarget = desiredYaw
    let turnRate = walkingNow ? 7 : 3.5
    if (greet && player) {
      turnTarget = Math.atan2(player.x - root.position.x, player.z - root.position.z)
      turnRate = 6
    }
    root.rotation.y = dampAngle(root.rotation.y, turnTarget, turnRate, dt)

    if (mixer) {
      play(walkingNow && actions.has('walk') ? 'walk' : 'idle')
      mixer.update(dt)
    }

    if (life) {
      // Who to look at: Nova while greeting or walking past, else a nearby friend now and then.
      let look = null
      const sleepy = !allowWander
      if (player) {
        const seen = lookAngles(player.x, player.z)
        const watching = greet || (!sleepy && seen.distance < personality.curiosity && Math.abs(seen.yaw) < 1.75)
        if (watching) look = { yaw: seen.yaw, pitch: seen.distance < 1.4 ? 0.12 : 0 }
      }
      friendTimer -= dt
      if (friendTimer <= 0) {
        friendTimer = 3 + Math.random() * 5
        lookFriend = null
        if (Math.random() < 0.55) {
          for (const id of personality.friends) {
            const spot = positions.get(id)
            if (!spot) continue
            const near = lookAngles(spot.x, spot.z)
            if (near.distance < 6 && Math.abs(near.yaw) < 1.6) {
              lookFriend = id
              break
            }
          }
        }
      }
      if (!look && lookFriend && mode === 'work' && !sleepy) {
        const spot = positions.get(lookFriend)
        if (spot) look = { yaw: lookAngles(spot.x, spot.z).yaw, pitch: 0 }
      }
      life.update(dt, root.quaternion, { time, walking: walkingNow, sleepy, look, greet })
    }
    if (vrm) stepVrm(vrm, dt, time)
    circle.x = root.position.x
    circle.z = root.position.z
    positions.set(resident.id, circle)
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
