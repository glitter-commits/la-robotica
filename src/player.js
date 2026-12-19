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
import { createLife } from './life.js'
import { WORLD_LIMIT } from './places.js'

const WALK_SPEED = 1.85
const RUN_SPEED = 4.35
const FADE_SECONDS = 0.22
const wish = new Vector3()

export function cameraRelativeWish(cameraYaw, inputX, inputZ, target) {
  const forwardX = Math.sin(cameraYaw)
  const forwardZ = Math.cos(cameraYaw)
  const rightX = -Math.cos(cameraYaw)
  const rightZ = Math.sin(cameraYaw)
  return target.set(rightX * inputX + forwardX * inputZ, 0, rightZ * inputX + forwardZ * inputZ)
}

const CLIP_ORDER = ['wave', 'run', 'walk', 'idle']

function chooseClip(input, moving, ownWave) {
  if (input.wave && !ownWave) return 'wave'
  if (!moving) return 'idle'
  if (input.run) return 'run'
  return 'walk'
}

function findClip(animations, name) {
  return (
    animations.find((clip) => clip.name === name) ||
    animations.find((clip) => clip.name.toLowerCase().endsWith(name)) ||
    null
  )
}

export function createPlayer(scene) {
  const group = new Group()
  const shadow = new Mesh(
    new CircleGeometry(0.38, 20),
    new MeshBasicMaterial({
      color: 0x07040c,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.025
  group.add(shadow)
  group.position.set(0, 0, -5)
  scene.add(group)

  const actions = new Map()
  let mixer = null
  let body = null
  let current = null
  let clipName = 'idle'
  let yaw = 0
  let life = null
  const spareBob = new Group()

  function fadeTo(name) {
    const next = actions.get(name)
    if (!next || current === next) {
      clipName = name
      return
    }
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(FADE_SECONDS).play()
    if (current) current.fadeOut(FADE_SECONDS)
    current = next
    clipName = name
  }

  function setModel(root, animations = []) {
    if (body) group.remove(body)
    body = root
    group.add(root)
    actions.clear()
    current = null
    if (mixer) mixer.stopAllAction()
    mixer = new AnimationMixer(root)
    for (const name of CLIP_ORDER) {
      const clip = findClip(animations, name)
      if (!clip) continue
      const action = mixer.clipAction(clip)
      action.setLoop(LoopRepeat, Infinity)
      action.clampWhenFinished = false
      action.enabled = true
      actions.set(name, action)
    }
    life = createLife(root, group, spareBob, 'nova-kandy')
    const idle = actions.get('idle')
    if (idle) {
      idle.play()
      current = idle
      clipName = 'idle'
    }
  }

  function update(dt, input, cameraYaw, boxes, circles) {
    cameraRelativeWish(cameraYaw, input.x, input.z, wish)
    const length = wish.length()
    const moving = length > 0.12
    let moved = false
    if (moving) {
      wish.multiplyScalar(1 / length)
      const targetYaw = Math.atan2(wish.x, wish.z)
      const delta = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw))
      yaw += delta * (1 - Math.exp(-10 * dt))
      const speed = (input.run ? RUN_SPEED : WALK_SPEED) * Math.min(length, 1)
      const beforeX = group.position.x
      const beforeZ = group.position.z
      const next = moveWithCollision(
        beforeX + wish.x * speed * dt,
        beforeZ + wish.z * speed * dt,
        0.38,
        boxes,
        circles,
        WORLD_LIMIT,
      )
      group.position.x = next.x
      group.position.z = next.z
      moved = Math.hypot(next.x - beforeX, next.z - beforeZ) > 0.0008
    }
    group.rotation.y = yaw
    // Nova waves with the same layered wave as everyone else instead of the stiff baked clip.
    const ownWave = Boolean(life?.rigged)
    if (ownWave && (input.wavePressed || (input.wave && !life.waving))) life.startWave()
    fadeTo(chooseClip(input, moving && moved, ownWave))
    if (mixer) mixer.update(dt)
    if (ownWave) life.update(dt, { walking: moving && moved })
  }

  function face(nextYaw) {
    yaw = nextYaw
    group.rotation.y = yaw
  }

  return {
    group,
    setModel,
    update,
    face,
    get yaw() {
      return yaw
    },
    get clipName() {
      return clipName
    },
    get hasClips() {
      return actions.size > 0
    },
  }
}
