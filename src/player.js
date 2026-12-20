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
// Nova gets going and slows down over a few frames instead of starting and stopping dead.
const ACCEL_RATE = 7.5
const RUN_ACCEL_RATE = 5
const BRAKE_RATE = 9
const wish = new Vector3()
const targetVelocity = new Vector3()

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
  const velocity = new Vector3()
  let speedNow = 0
  let stepPhase = 0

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
    const pushing = length > 0.12
    targetVelocity.set(0, 0, 0)
    if (pushing) {
      wish.multiplyScalar(1 / length)
      const targetYaw = Math.atan2(wish.x, wish.z)
      const delta = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw))
      yaw += delta * (1 - Math.exp(-10 * dt))
      const top = (input.run ? RUN_SPEED : WALK_SPEED) * Math.min(length, 1)
      targetVelocity.copy(wish).multiplyScalar(top)
    }
    const rate = !pushing ? BRAKE_RATE : input.run ? RUN_ACCEL_RATE : ACCEL_RATE
    velocity.lerp(targetVelocity, 1 - Math.exp(-rate * dt))
    if (!pushing && velocity.lengthSq() < 0.0025) velocity.set(0, 0, 0)
    let moved = false
    const beforeX = group.position.x
    const beforeZ = group.position.z
    if (velocity.lengthSq() > 0) {
      const next = moveWithCollision(
        beforeX + velocity.x * dt,
        beforeZ + velocity.z * dt,
        0.38,
        boxes,
        circles,
        WORLD_LIMIT,
      )
      group.position.x = next.x
      group.position.z = next.z
    }
    const travelled = Math.hypot(group.position.x - beforeX, group.position.z - beforeZ)
    speedNow = dt > 0 ? travelled / dt : 0
    // Walking into a wall bleeds off speed so Nova doesn't moonwalk against it.
    if (velocity.lengthSq() > 0 && speedNow < velocity.length() * 0.5) velocity.multiplyScalar(Math.exp(-6 * dt))
    moved = speedNow > 0.25
    const moving = pushing || speedNow > 0.4
    group.rotation.y = yaw
    // Nova waves with the same layered wave as everyone else instead of the stiff baked clip.
    const ownWave = Boolean(life?.rigged)
    if (ownWave && (input.wavePressed || (input.wave && !life.waving))) life.startWave()
    const running = input.run && speedNow > (WALK_SPEED + RUN_SPEED) / 2 - 0.4
    fadeTo(chooseClip({ ...input, run: running }, moving && moved, ownWave))
    // Feet keep pace with the body as it speeds up and slows down.
    const walkAction = actions.get('walk')
    const runAction = actions.get('run')
    if (walkAction) walkAction.timeScale = clipName === 'walk' ? Math.min(1.25, Math.max(0.55, speedNow / WALK_SPEED)) : 1
    if (runAction) runAction.timeScale = clipName === 'run' ? Math.min(1.15, Math.max(0.7, speedNow / RUN_SPEED)) : 1
    if (mixer) mixer.update(dt)
    const stepAction = clipName === 'run' ? runAction : clipName === 'walk' ? walkAction : null
    if (stepAction) stepPhase = (stepAction.time / stepAction.getClip().duration) * 2
    else if (moved) stepPhase += dt * (speedNow > 2.6 ? 3.2 : 1.9)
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
    // Metres per second actually travelled this frame.
    get speed() {
      return speedNow
    },
    get running() {
      return clipName === 'run'
    },
    // Counts up by 1 per footstep (two per walk/run clip loop).
    get stepPhase() {
      return stepPhase
    },
    get hasClips() {
      return actions.size > 0
    },
  }
}
