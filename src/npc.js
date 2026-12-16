import {
  AnimationMixer,
  CircleGeometry,
  Group,
  LoopRepeat,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three'
import { moveWithCollision } from './collision.js'
import { tickGesture } from './gestures.js'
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

export function createNpc(scene, resident, loaded) {
  const root = new Group()
  const bob = new Group()
  root.add(bob)

  let prop = null
  let mixer = null
  let vrm = null
  const actions = new Map()

  if (loaded) {
    bob.add(loaded.scene)
    vrm = loaded.vrm
    if (vrm) calmSkirtSprings(vrm)
    else if (!loaded.animations?.length) relaxHorizontalArms(loaded.scene)
    if (loaded.animations?.length) {
      mixer = new AnimationMixer(loaded.scene)
      for (const clip of loaded.animations) {
        const action = mixer.clipAction(clip)
        action.setLoop(LoopRepeat, Infinity)
        actions.set(clipKey(clip.name), action)
      }
      const idle = actions.get('idle')
      if (idle) idle.play()
    }
    const label = makeLabel(resident.name, 1.45)
    label.position.y = 2.2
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

  const points = [
    new Vector3(resident.position[0], 0, resident.position[2]),
    ...resident.wander.map(([x, z]) => new Vector3(x, 0, z)),
  ]
  let mode = 'work'
  let timer = 1.5 + Math.random() * 4
  let walkTime = 0
  let index = 0
  let clip = 'idle'
  let time = Math.random() * 4
  const circle = { x: root.position.x, z: root.position.z, radius: 0.42 }

  function play(name) {
    const next = actions.get(name)
    if (!next || clip === name) return
    const previous = actions.get(clip)
    next.reset().fadeIn(0.25).play()
    if (previous) previous.fadeOut(0.25)
    clip = name
  }

  function update(dt, obstacles, player) {
    time += dt
    timer -= dt
    const working = mode === 'work'
    if (working && timer <= 0) {
      mode = 'walk'
      walkTime = 0
      index = (index + 1) % points.length
    }

    if (!working) {
      const target = points[index]
      const dx = target.x - root.position.x
      const dz = target.z - root.position.z
      const distance = Math.hypot(dx, dz)
      walkTime += dt
      if (distance < 0.18 || walkTime > 7) {
        mode = 'work'
        timer = 4 + Math.random() * 4
        root.rotation.y = resident.facing
      } else {
        const step = Math.min(0.82 * dt, distance)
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
        root.rotation.y = Math.atan2(dx, dz)
      }
    }

    bob.position.y = mixer ? 0 : Math.sin(time * (working ? 2 : 7)) * (working ? 0.025 : 0.045)
    tickGesture(resident.gesture, prop, time, mode === 'work')
    if (mixer) {
      play(mode === 'walk' && actions.has('walk') ? 'walk' : 'idle')
      mixer.update(dt)
    }
    if (vrm) stepVrm(vrm, dt, time)
    circle.x = root.position.x
    circle.z = root.position.z
  }

  return {
    resident,
    circle,
    update,
    get x() {
      return root.position.x
    },
    get z() {
      return root.position.z
    },
  }
}
