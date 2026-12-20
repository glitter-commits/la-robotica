// The life layer: small procedural motion added on top of the baked clips so
// residents breathe, shift their weight, blink, look at you and wave like
// themselves. Every rig in models/residents shares one canned idle and one
// stiff wave (it moves the right arm only), so this is where personality lives.
// Settings come from src/data/personalities.json. Runs after mixer.update().
// The mixer skips writing a bone whose clip value has not changed, so each frame
// starts by putting back the clean clip pose we saw last time (see restore()).

import { Quaternion, Vector3 } from 'three'
import personalities from './data/personalities.json' with { type: 'json' }

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const qRoot = new Quaternion()
const qRootInv = new Quaternion()
const qParent = new Quaternion()
const qDelta = new Quaternion()
const qTmp = new Quaternion()
const qIdentity = new Quaternion()
const vA = new Vector3()
const vB = new Vector3()
const vDir = new Vector3()
const vTarget = new Vector3()

const BONES = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
  'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
]

export const WAVE_STYLES = ['big', 'small', 'royal', 'salute', 'double', 'point', 'nod']
export const QUIRKS = [
  'glance', 'look-around', 'head-tilt', 'shoulder-roll', 'stretch', 'look-up', 'look-down',
  'nod-to-beat', 'bounce', 'sway', 'scan', 'fidget', 'chin-up', 'look-away', 'weight-shift',
  'phone', 'stretch-arms', 'sky',
]
// Everyday beats anyone might do now and then, on top of their own quirks:
// TownLink buzzes, a morning stretch, a look up at the stars after dark.
const EVERYDAY_CHANCE = 0.3

export function personalityFor(id) {
  return { ...personalities.defaults, ...(personalities.residents[id] ?? {}) }
}

export function greetingFor(id, block) {
  return personalities.residents[id]?.greetings?.[block] ?? null
}

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const smooth = (v) => {
  const t = clamp01(v)
  return t * t * (3 - 2 * t)
}
const easeOut = (v) => 1 - (1 - clamp01(v)) ** 3
const easeInOut = (v) => {
  const t = clamp01(v)
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}
// Rise, hold, fall: 0 -> 1 -> 0 over 0..1 with soft edges.
const bell = (u, edge = 0.25) => smooth(u / edge) * smooth((1 - u) / edge)
// Frame-rate independent approach.
const approach = (current, target, rate, dt) => current + (target - current) * (1 - Math.exp(-rate * dt))

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

// Rotate a bone about an axis given in the character's own frame
// (+X left side of the body, +Y up, +Z forward).
function turnBone(bone, root, axis, angle) {
  if (!bone?.parent || Math.abs(angle) < 1e-5) return
  root.getWorldQuaternion(qRoot)
  bone.parent.getWorldQuaternion(qParent)
  vDir.copy(axis).applyQuaternion(qRoot)
  qDelta.setFromAxisAngle(vDir, angle)
  qTmp.copy(qParent).invert().multiply(qDelta).multiply(qParent)
  bone.quaternion.premultiply(qTmp)
}

// Swing a bone so the segment to its child points along dir (character frame), blended by weight.
function aimBone(bone, child, root, dir, weight) {
  if (!bone?.parent || !child || weight <= 0.001) return
  root.getWorldQuaternion(qRoot)
  bone.getWorldPosition(vA)
  child.getWorldPosition(vB)
  vB.sub(vA)
  if (vB.lengthSq() < 1e-8) return
  vB.normalize()
  vTarget.copy(dir).normalize().applyQuaternion(qRoot)
  qDelta.setFromUnitVectors(vB, vTarget)
  qTmp.copy(qIdentity).slerp(qDelta, clamp01(weight))
  bone.parent.getWorldQuaternion(qParent)
  qDelta.copy(qParent).invert().multiply(qTmp).multiply(qParent)
  bone.quaternion.premultiply(qDelta)
}

function dir(x, y, z) {
  return new Vector3(x, y, z)
}

// Arm targets per wave style, for the right arm (side = -1). Mirrored for the left.
// upper: shoulder to elbow. fore: elbow to wrist, before the wave wobble.
const ARM_POSES = {
  big: { upper: dir(-0.62, 0.7, 0.32), fore: dir(-0.12, 1, 0.12), wobble: 0.5, hz: 2.3 },
  small: { upper: dir(-0.3, -0.6, 0.5), fore: dir(-0.28, 0.85, 0.45), wobble: 0.32, hz: 2.9 },
  royal: { upper: dir(-0.42, -0.4, 0.55), fore: dir(-0.22, 0.9, 0.38), wobble: 0.16, hz: 1.1, twist: 0.7 },
  salute: { upper: dir(-0.78, 0.25, 0.5), fore: dir(0.6, 0.62, 0.2), release: dir(-0.55, 0.75, 0.45), wobble: 0, hz: 0 },
  double: { upper: dir(-0.6, 0.75, 0.25), fore: dir(-0.1, 1, 0.1), wobble: 0.55, hz: 2.7 },
  point: { upper: dir(-0.25, 0.02, 0.97), fore: dir(-0.08, 0.18, 1), wobble: 0, hz: 0, pump: 0.22 },
}

// Arm targets for idle beats that use the arms (right arm; mirrored for the left).
const QUIRK_ARMS = {
  phone: { upper: dir(-0.08, -0.92, 0.3), fore: dir(0.34, 0.3, 0.9) },
  'stretch-arms': { upper: dir(-0.22, 0.97, 0.06), fore: dir(0.08, 1, -0.04), both: true },
}

export function createLife(model, root, bob, id) {
  const p = personalityFor(id)
  const bones = {}
  for (const name of BONES) bones[name] = model?.getObjectByName(name) ?? null
  const rigged = Boolean(bones.head && bones.spine && bones.neck)
  const armsReady = Boolean(bones.rightUpperArm && bones.rightLowerArm && bones.rightHand
    && bones.leftUpperArm && bones.leftLowerArm && bones.leftHand)

  // Clean clip pose and what we wrote, per bone, so offsets never pile up.
  const tracked = BONES.map((name) => bones[name]).filter(Boolean)
  const base = tracked.map((bone) => bone.quaternion.clone())
  const written = tracked.map((bone) => bone.quaternion.clone())
  const hipsBase = bones.hips ? bones.hips.position.clone() : null
  const hipsWritten = bones.hips ? bones.hips.position.clone() : null

  function restore() {
    tracked.forEach((bone, i) => {
      if (bone.quaternion.equals(written[i])) bone.quaternion.copy(base[i])
      else base[i].copy(bone.quaternion)
    })
    if (hipsBase) {
      if (bones.hips.position.equals(hipsWritten)) bones.hips.position.copy(hipsBase)
      else hipsBase.copy(bones.hips.position)
    }
  }

  function remember() {
    tracked.forEach((bone, i) => written[i].copy(bone.quaternion))
    if (hipsWritten) hipsWritten.copy(bones.hips.position)
  }

  const blinkers = []
  model?.traverse((obj) => {
    const index = obj.morphTargetDictionary?.blink
    if (obj.isMesh && index !== undefined && obj.morphTargetInfluences) blinkers.push([obj, index])
  })

  const energy = p.energy
  const tempo = p.tempo
  const seed = Math.random() * 100
  let time = seed

  // Head and torso look direction, smoothed.
  let lookYaw = 0
  let lookPitch = 0
  let glanceYaw = 0
  let glancePitch = 0
  let glanceTimer = 1 + Math.random() * 3

  let blinkTimer = 0.5 + Math.random() * 3
  let blinkAge = 1
  let doubleBlink = false

  let quirk = null
  let quirkAge = 0
  let quirkLength = 0
  let quirkTimer = 3 + Math.random() * 6

  let wave = null

  function nextBlink(rate) {
    blinkTimer = (1.6 + Math.random() * 4.2) / rate
    blinkAge = 0
    doubleBlink = Math.random() < 0.18
  }

  function startWave(style = p.wave) {
    const chosen = WAVE_STYLES.includes(style) ? style : 'big'
    const useArms = armsReady && chosen !== 'nod'
    const length = (chosen === 'nod' ? 1.5 : chosen === 'salute' ? 2.2 : 2.5) / (0.75 + tempo * 0.25)
    wave = { style: useArms ? chosen : 'nod', age: 0, length }
    // A blink right as they notice you reads as warmth.
    blinkAge = 0
    return wave.length
  }

  function everydayQuirk(ctx) {
    if (ctx.dark) return 'sky'
    if (ctx.block === 'morning' && Math.random() < 0.5) return armsReady ? 'stretch-arms' : 'stretch'
    return armsReady ? 'phone' : 'look-down'
  }

  function startQuirk(name) {
    quirk = name
    quirkAge = 0
    quirkLength = {
      'nod-to-beat': 3.6, sway: 3.6, 'weight-shift': 3.6, 'look-around': 3.2, scan: 3.2,
      phone: 4.6 + Math.random() * 2.5, 'stretch-arms': 2.8, sky: 3.4,
    }[name] ?? 1.8
    quirkLength /= 0.7 + tempo * 0.3
  }

  function pickQuirk(sleepy, ctx = {}) {
    const list = (p.quirks ?? []).filter((q) => QUIRKS.includes(q))
    if (sleepy) {
      quirkTimer = 6 + Math.random() * 6
      return
    }
    if (!list.length || Math.random() < EVERYDAY_CHANCE) startQuirk(everydayQuirk(ctx))
    else startQuirk(list[Math.floor(Math.random() * list.length)])
  }

  // Quirk pose offsets for this frame: head yaw/pitch/roll, chest pitch, hips roll, bounce.
  function quirkPose() {
    const out = { yaw: 0, pitch: 0, roll: 0, chest: 0, hips: 0, lift: 0, shoulders: 0, arms: 0 }
    if (!quirk) return out
    const u = quirkAge / quirkLength
    const env = bell(u)
    const t = quirkAge
    switch (quirk) {
      case 'glance': out.yaw = env * (seed % 2 < 1 ? 0.65 : -0.65); out.pitch = env * 0.05; break
      case 'look-around': out.yaw = Math.sin(u * Math.PI * 2) * 0.7 * env; out.pitch = -0.08 * env; break
      case 'head-tilt': out.roll = env * (seed % 2 < 1 ? 0.22 : -0.22); out.yaw = env * 0.1; break
      case 'shoulder-roll': out.shoulders = Math.sin(u * Math.PI * 2) * 0.12 * env; out.chest = -0.04 * env; break
      case 'stretch': out.chest = -0.16 * env; out.pitch = -0.22 * env; out.shoulders = 0.1 * env; break
      case 'look-up': out.pitch = -0.42 * env; out.chest = -0.06 * env; break
      case 'look-down': out.pitch = 0.36 * env; out.chest = 0.07 * env; break
      case 'nod-to-beat': out.pitch = Math.abs(Math.sin(t * Math.PI * (1.6 + energy * 0.6))) * 0.13 * env; out.lift = Math.abs(Math.sin(t * Math.PI * (1.6 + energy * 0.6))) * 0.012 * env; break
      case 'bounce': out.lift = Math.abs(Math.sin(t * Math.PI * 3.2)) * 0.03 * env; out.pitch = -0.05 * env; break
      case 'sway': out.hips = Math.sin(t * 1.9) * 0.07 * env; out.roll = -Math.sin(t * 1.9) * 0.05 * env; break
      case 'scan': {
        // Precise eased steps, like a camera sweeping a room.
        const step = Math.min(3, Math.floor(u * 4))
        const into = easeInOut((u * 4) % 1 * 2)
        const marks = [0, 0.55, -0.55, 0]
        const from = marks[step]
        const to = marks[Math.min(3, step + 1)]
        out.yaw = (from + (to - from) * into) * env
        break
      }
      case 'fidget': out.yaw = Math.sin(t * 9.1) * 0.08 * env; out.roll = Math.sin(t * 7.3) * 0.07 * env; out.lift = Math.abs(Math.sin(t * 6)) * 0.01 * env; break
      case 'chin-up': out.pitch = -0.18 * env; out.chest = -0.05 * env; break
      case 'look-away': out.yaw = (seed % 2 < 1 ? 0.85 : -0.85) * env; out.roll = 0.08 * env; out.pitch = -0.1 * env; break
      case 'weight-shift': out.hips = Math.sin(u * Math.PI) * 0.09 * (seed % 2 < 1 ? 1 : -1); break
      case 'phone': {
        // Eyes down to the screen, a little scroll nod, then a glance back up near the end.
        const e = bell(u, 0.12)
        out.pitch = (0.42 + Math.sin(t * 1.3) * 0.04) * e - smooth((u - 0.82) / 0.1) * 0.3 * e
        out.chest = 0.05 * e
        out.roll = (seed % 2 < 1 ? 0.06 : -0.06) * e
        out.arms = e
        break
      }
      case 'stretch-arms': out.chest = -0.2 * env; out.pitch = -0.28 * env; out.lift = 0.025 * env; out.arms = env; break
      case 'sky': out.pitch = -0.6 * env; out.chest = -0.1 * env; out.yaw = Math.sin(u * Math.PI) * 0.25 * env; break
      default: break
    }
    return out
  }

  // Wave layer: arms, plus the torso and head pose that make it read as a greeting.
  function wavePose(out) {
    if (!wave) return
    const { style, age, length } = wave
    const u = age / length
    const antic = 0.12
    const rise = 0.22
    const fall = 0.24
    // Weight: small dip back during anticipation, eased rise, hold, eased fall.
    let w
    if (u < antic) w = -0.12 * Math.sin((u / antic) * Math.PI)
    else if (u < antic + rise) w = easeOut((u - antic) / rise)
    else if (u < 1 - fall) w = 1
    else w = 1 - easeInOut((u - (1 - fall)) / fall)
    const weight = Math.max(0, w)
    const holdAge = Math.max(0, age - length * (antic + rise * 0.6))
    // Overshoot on arrival that settles, then a gently fading wobble.
    const settle = Math.exp(-holdAge * 7) * Math.sin(holdAge * 16) * 0.12
    const fade = 1 - smooth((u - 0.55) / 0.4) * 0.45
    out.wave = { style, weight, holdAge, settle, fade, dip: Math.min(0, w), u }
    // Body: little dip forward in anticipation, lift and lean as the arm goes up.
    out.chest += -0.06 * weight * (0.6 + energy * 0.6) + Math.min(0, w) * -0.5
    out.pitch += style === 'nod'
      ? Math.sin(Math.min(1, u * 1.6) * Math.PI) * 0.26 + Math.sin(Math.max(0, u * 1.6 - 1) * Math.PI * 1.6) * 0.1
      : Math.exp(-holdAge * 3) * Math.sin(Math.min(holdAge * 6, Math.PI)) * 0.12 * weight
    out.roll += (p.hand === 'left' ? -1 : 1) * 0.1 * weight * (style === 'double' || style === 'nod' ? 0.3 : 1)
    out.lift += style === 'double' ? Math.abs(Math.sin(holdAge * 6.5)) * 0.035 * weight : 0
    out.hips += (p.hand === 'left' ? -1 : 1) * 0.04 * weight
  }

  function driveArm(side, pose, info, mirrorPhase) {
    const upper = side < 0 ? bones.rightUpperArm : bones.leftUpperArm
    const lower = side < 0 ? bones.rightLowerArm : bones.leftLowerArm
    const hand = side < 0 ? bones.rightHand : bones.leftHand
    const { weight, holdAge, settle, fade, style } = info
    const m = (v) => vA.set(v.x * -side, v.y, v.z)
    const lift = settle
    const upperDir = m(pose.upper).clone()
    upperDir.y += lift
    aimBone(upper, lower, root, upperDir, weight)
    let foreDir = m(pose.fore).clone()
    if (style === 'salute' && pose.release) {
      const out = easeInOut((info.u - 0.55) / 0.25)
      foreDir.lerp(m(pose.release), out)
    }
    const hz = pose.hz * (0.8 + tempo * 0.2)
    const phase = holdAge * hz * Math.PI * 2 + mirrorPhase
    const wobble = pose.wobble * fade * (0.7 + energy * 0.5) * smooth(holdAge * 3)
    // Forearm swings side to side about the forward axis; the hand follows a beat later.
    foreDir.applyAxisAngle(Z, Math.sin(phase) * wobble * -side)
    if (pose.pump) foreDir.applyAxisAngle(X, -Math.abs(Math.sin(holdAge * 7)) * pose.pump * smooth(holdAge * 3))
    aimBone(lower, hand, root, foreDir, weight)
    turnBone(hand, root, Z, Math.sin(phase - 0.9) * wobble * 0.7 * -side * weight)
    if (pose.twist) turnBone(hand, root, Y, Math.sin(holdAge * 3.2) * pose.twist * weight)
    turnBone(hand, root, X, -0.25 * weight)
  }

  function update(dt, ctx = {}) {
    time += dt
    const sleepy = Boolean(ctx.sleepy)
    const mood = sleepy ? 0.45 : ctx.night ? 0.8 : 1
    if (wave) {
      wave.age += dt
      if (wave.age >= wave.length) wave = null
    }
    if (quirk) {
      quirkAge += dt
      if (quirkAge >= quirkLength) {
        quirk = null
        quirkTimer = (4 + Math.random() * 8) / (0.6 + energy * 0.6)
      }
    } else if (!wave && !ctx.walking) {
      quirkTimer -= dt
      if (quirkTimer <= 0) pickQuirk(sleepy, ctx)
    }
    // Walking off or being greeted cuts an idle beat short instead of scrolling while strolling.
    if (quirk && (ctx.walking || wave) && quirkAge < quirkLength - 0.35) quirkAge = Math.max(quirkAge, quirkLength - 0.35)

    // Where to look: the player when close and roughly in front, otherwise idle glances.
    let wantYaw = 0
    let wantPitch = p.chin ?? 0
    const facing = root.rotation.y
    if (ctx.player) {
      const dx = ctx.player.x - root.position.x
      const dz = ctx.player.z - root.position.z
      const distance = Math.hypot(dx, dz)
      const rel = wrapAngle(Math.atan2(dx, dz) - facing)
      const interest = ctx.attentive ? 1 : (p.curiosity ?? 0.7)
      if (distance < 5.5 * interest + 0.8 && Math.abs(rel) < 2.1) {
        wantYaw = Math.max(-1.15, Math.min(1.15, rel))
        wantPitch += distance < 1.4 ? 0.12 : 0.04
      }
    }
    // Nobody to greet: glance at a neighbour passing close by.
    if (!wantYaw && ctx.lookAt) {
      const rel = wrapAngle(Math.atan2(ctx.lookAt.x - root.position.x, ctx.lookAt.z - root.position.z) - facing)
      if (Math.abs(rel) < 1.9) wantYaw = Math.max(-1.05, Math.min(1.05, rel)) * (ctx.chatting ? 1 : 0.8)
    }
    glanceTimer -= dt
    if (glanceTimer <= 0) {
      glanceTimer = (1.5 + Math.random() * 4) / (0.6 + energy * 0.6)
      const roam = 0.12 + energy * 0.25
      glanceYaw = (Math.random() * 2 - 1) * roam
      glancePitch = (Math.random() * 2 - 1) * 0.06
    }
    const lookRate = (ctx.attentive ? 7 : 4) * (0.7 + tempo * 0.3)
    lookYaw = approach(lookYaw, wantYaw + glanceYaw * (wantYaw ? 0.25 : 1), lookRate, dt)
    lookPitch = approach(lookPitch, wantPitch + glancePitch, lookRate, dt)

    // Blinks.
    blinkTimer -= dt
    if (blinkTimer <= 0) nextBlink(p.blinkRate ?? 1)
    blinkAge += dt
    const blinkCurve = (a) => (a < 0.06 ? a / 0.06 : a < 0.16 ? 1 - (a - 0.06) / 0.1 : 0)
    let blink = blinkCurve(blinkAge)
    if (doubleBlink && blinkAge > 0.2) blink = Math.max(blink, blinkCurve(blinkAge - 0.2))
    if (sleepy) blink = Math.max(blink, 0.45)
    for (const [mesh, index] of blinkers) mesh.morphTargetInfluences[index] = blink

    const pose = quirkPose()
    wavePose(pose)
    const breathHz = (0.22 + energy * 0.08) * mood
    const breath = Math.sin(time * Math.PI * 2 * breathHz)
    const shift = Math.sin(time * (0.32 + tempo * 0.06) + seed) * (0.03 + (p.sway ?? 0.5) * 0.03) * mood

    if (!rigged) {
      // Bodies without a usable skeleton (Wheatley, the capsules): lean the whole body instead.
      bob.rotation.set(0, 0, 0)
      bob.rotation.x = (lookPitch * 0.3 + pose.pitch * 0.6 + pose.chest) * 0.8
      bob.rotation.z = -(pose.roll * 0.5 + shift * 0.6) + (ctx.gait ? Math.sin(ctx.gait.phase) * ctx.gait.hipSway * ctx.gait.amount * 1.6 : 0)
      bob.rotation.y = lookYaw * 0.35 + pose.yaw * 0.3
      bob.position.y = pose.lift * 2 + (wave ? Math.abs(Math.sin(wave.age * 7)) * 0.05 * (1 - wave.age / wave.length) : 0)
      return
    }

    restore()
    // Posture and breathing.
    const lean = p.lean ?? 0
    turnBone(bones.hips, root, Z, shift + pose.hips)
    if (pose.lift && bones.hips.parent) {
      bones.hips.parent.getWorldScale(vB)
      bones.hips.position.y += pose.lift / Math.max(0.001, vB.y)
    }
    turnBone(bones.spine, root, Z, -shift * 0.6)
    turnBone(bones.spine, root, X, lean * 0.6 + breath * 0.012)
    turnBone(bones.chest, root, X, lean * 0.4 + breath * 0.022 * (0.8 + energy * 0.4) + pose.chest)
    // Walking: hips roll and twist with each stride, shoulders answer, the head keeps level.
    let gaitRoll = 0
    if (ctx.gait && ctx.gait.amount > 0.01) {
      const g = ctx.gait
      const s = Math.sin(g.phase)
      gaitRoll = s * g.hipSway * g.amount
      turnBone(bones.hips, root, Z, gaitRoll)
      turnBone(bones.hips, root, Y, s * g.counter * 0.6 * g.amount)
      turnBone(bones.chest, root, Y, -s * g.counter * g.amount)
      turnBone(bones.spine, root, Z, -gaitRoll * 0.5)
      if (bones.hips.parent) {
        bones.hips.parent.getWorldScale(vB)
        const lift = (Math.abs(Math.cos(g.phase)) - 0.5) * g.bob * g.amount
        bones.hips.position.y += lift / Math.max(0.001, vB.y)
      }
    }
    turnBone(bones.leftShoulder, root, Z, breath * 0.018 + pose.shoulders)
    turnBone(bones.rightShoulder, root, Z, -breath * 0.018 - pose.shoulders)

    // Head and neck share the look, the chest takes a little of it.
    const yaw = lookYaw + pose.yaw
    turnBone(bones.chest, root, Y, yaw * 0.18)
    turnBone(bones.neck, root, Y, yaw * 0.32)
    turnBone(bones.head, root, Y, yaw * 0.5)
    turnBone(bones.neck, root, X, (lookPitch + pose.pitch) * 0.4)
    turnBone(bones.head, root, X, (lookPitch + pose.pitch) * 0.6)
    // Keep the eyes level against the weight shift, plus the personal tilt.
    turnBone(bones.head, root, Z, shift * 0.5 + (p.tilt ?? 0) + pose.roll - gaitRoll * (ctx.gait?.steady ?? 0) * 0.6)

    if (quirk && QUIRK_ARMS[quirk] && armsReady && pose.arms > 0.001 && !pose.wave) {
      const qa = QUIRK_ARMS[quirk]
      const side = p.hand === 'left' ? 1 : -1
      const info = { weight: pose.arms, holdAge: quirkAge, settle: 0, fade: 1, style: quirk, u: quirkAge / quirkLength }
      const armPose = { ...qa, wobble: 0, hz: 0 }
      driveArm(side, armPose, info, 0)
      if (qa.both) driveArm(-side, armPose, info, 0)
      // Thumb scrolling.
      if (quirk === 'phone') turnBone(side < 0 ? bones.rightHand : bones.leftHand, root, X, Math.sin(quirkAge * 5.5) * 0.08 * pose.arms)
    }

    if (pose.wave && pose.wave.style !== 'nod' && armsReady) {
      const style = pose.wave.style
      const armPose = ARM_POSES[style]
      const side = p.hand === 'left' ? 1 : -1
      driveArm(side, armPose, pose.wave, 0)
      if (style === 'double') driveArm(-side, armPose, pose.wave, Math.PI)
      else {
        // The free arm answers a little instead of hanging dead.
        const other = side < 0 ? bones.leftUpperArm : bones.rightUpperArm
        turnBone(other, root, Z, side * -0.08 * pose.wave.weight)
        turnBone(other, root, X, -0.1 * pose.wave.weight)
      }
    }
    remember()
  }

  return {
    update,
    startWave,
    // Play one idle beat now (for tests and scripted moments).
    playQuirk(name) {
      if (QUIRKS.includes(name)) startQuirk(name)
    },
    get waving() {
      return Boolean(wave)
    },
    get rigged() {
      return rigged
    },
    get quirk() {
      return quirk
    },
    personality: p,
  }
}
