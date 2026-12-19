// Small layers of procedural motion on top of each resident's baked clips, so they
// stop looking like statues that play one canned loop: breathing and weight shifts,
// blinking, a head that follows Nova and friends, a softer wave with anticipation and
// a lean, follow-through in the wrists, and per-resident habits from resident-life.json.
// Everything here runs after the AnimationMixer, as a small offset on the clip pose.
import { Euler, MathUtils, Quaternion, Vector3 } from 'three'

const GREETINGS = new Set(['wave', 'small-wave', 'big-wave', 'nod', 'bow'])
const QUIRKS = new Set(['scan', 'sky-gaze', 'beat-bob', 'still', 'fidget'])

// lifeData is src/data/resident-life.json (passed in so Node checks can load this file too).
export function personalityFor(lifeData, id) {
  const base = lifeData.default
  const own = lifeData.residents[id] ?? {}
  const merged = { ...base, ...own, friends: own.friends ?? base.friends }
  if (!GREETINGS.has(merged.greeting)) merged.greeting = 'wave'
  if (!QUIRKS.has(merged.quirk)) merged.quirk = 'scan'
  merged.energy = MathUtils.clamp(Number(merged.energy) || 1, 0.4, 1.6)
  merged.posture = MathUtils.clamp(Number(merged.posture) || 0, -1, 1)
  return merged
}

export function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

// Frame-rate independent ease toward a target.
export function damp(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt))
}

export function dampAngle(current, target, rate, dt) {
  return current + wrapAngle(target - current) * (1 - Math.exp(-rate * dt))
}

// 0 at the edges, 1 in the middle, smooth on both sides.
function bump(p, start, end) {
  if (p <= start || p >= end) return 0
  const t = (p - start) / (end - start)
  return Math.sin(Math.PI * t) ** 2
}

const euler = new Euler(0, 0, 0, 'YXZ')
const qChar = new Quaternion()
const qParent = new Quaternion()
const qWorld = new Quaternion()
const qTmp = new Quaternion()
const qDelta = new Quaternion()
const axis = new Vector3()

// Rotate a bone in the character's own frame (+Z forward, +X pitch forward, +Y turn, +Z roll),
// whatever way the rig's bone axes point.
function rotateInCharacterFrame(bone, rootQuat, pitch, yaw, roll) {
  if (!bone?.parent || (pitch === 0 && yaw === 0 && roll === 0)) return
  euler.set(pitch, yaw, roll)
  qChar.setFromEuler(euler)
  qWorld.copy(rootQuat).multiply(qChar).multiply(qTmp.copy(rootQuat).invert())
  bone.parent.getWorldQuaternion(qParent)
  qTmp.copy(qParent).invert().multiply(qWorld).multiply(qParent)
  bone.quaternion.premultiply(qTmp)
}

// three's AnimationMixer only writes a bone when the clip value changes, so an offset
// added last frame can still be sitting on the bone. Put the clip pose back first.
function createRestorer(bonesList) {
  const entries = bonesList.filter(Boolean).map((bone) => ({ bone, base: new Quaternion(), result: new Quaternion(), primed: false }))
  return {
    begin() {
      for (const entry of entries) {
        if (entry.primed && entry.bone.quaternion.equals(entry.result)) entry.bone.quaternion.copy(entry.base)
        entry.base.copy(entry.bone.quaternion)
      }
    },
    end() {
      for (const entry of entries) {
        entry.result.copy(entry.bone.quaternion)
        entry.primed = true
      }
    },
  }
}

function findBone(root, ...names) {
  for (const name of names) {
    const found = root.getObjectByName(name)
    if (found) return found
  }
  return null
}

// A wrist that lags behind the forearm and overshoots a little.
function createWristLag(lowerArm, hand) {
  if (!lowerArm || !hand) return null
  const previous = new Quaternion()
  const offset = new Vector3()
  const velocity = new Vector3()
  const target = new Vector3()
  let primed = false
  return {
    update(dt, weight) {
      if (!primed) {
        previous.copy(lowerArm.quaternion)
        primed = true
        return
      }
      qDelta.copy(previous).invert().multiply(lowerArm.quaternion)
      previous.copy(lowerArm.quaternion)
      if (qDelta.w < 0) qDelta.set(-qDelta.x, -qDelta.y, -qDelta.z, -qDelta.w)
      const angle = 2 * Math.acos(Math.min(1, qDelta.w))
      const s = Math.sqrt(Math.max(0, 1 - qDelta.w * qDelta.w))
      if (s > 1e-5 && dt > 0) target.set(qDelta.x / s, qDelta.y / s, qDelta.z / s).multiplyScalar((-angle / dt) * 0.06)
      else target.set(0, 0, 0)
      target.clampLength(0, 0.55)
      // Under-damped spring: the hand trails, then swings slightly past.
      const k = 140
      const c = 2 * Math.sqrt(k) * 0.42
      velocity.addScaledVector(target.sub(offset).multiplyScalar(k).addScaledVector(velocity, -c), dt)
      offset.addScaledVector(velocity, dt)
      offset.clampLength(0, 0.6)
      const length = offset.length() * weight
      if (length < 1e-4) return
      axis.copy(offset).normalize()
      qTmp.setFromAxisAngle(axis, length)
      hand.quaternion.premultiply(qTmp)
    },
  }
}

function findBlinkTargets(root) {
  const targets = []
  root.traverse((obj) => {
    const dict = obj.morphTargetDictionary
    if (!dict || !obj.morphTargetInfluences) return
    const index = dict.blink ?? dict.Blink ?? dict.eyesClosed
    if (index !== undefined) targets.push([obj, index])
  })
  return targets
}

export function createLife(modelRoot, personality) {
  const p = personality
  const bones = {
    hips: findBone(modelRoot, 'hips'),
    spine: findBone(modelRoot, 'spine'),
    chest: findBone(modelRoot, 'chest', 'upperChest'),
    neck: findBone(modelRoot, 'neck'),
    head: findBone(modelRoot, 'head', 'eye'),
  }
  const hands = [findBone(modelRoot, 'rightHand'), findBone(modelRoot, 'leftHand')]
  const wrists = [
    createWristLag(findBone(modelRoot, 'rightLowerArm'), hands[0]),
    createWristLag(findBone(modelRoot, 'leftLowerArm'), hands[1]),
  ].filter(Boolean)
  const restorer = createRestorer([...Object.values(bones), ...hands])
  const blinkTargets = findBlinkTargets(modelRoot)
  const seed = Math.random() * 100

  let lookYaw = 0
  let lookPitch = 0
  let idleWeight = 1
  let lean = 0
  let blinkTimer = 1 + Math.random() * p.blinkEvery
  let blinkPhase = -1
  let saccadeTimer = 0
  let saccadeYaw = 0
  let saccadePitch = 0
  let quirkTimer = 4 + Math.random() * 6
  let quirkLeft = 0
  let quirkYaw = 0
  let lastLookYaw = 0

  function blink(dt, bigTurn) {
    if (!blinkTargets.length) return
    blinkTimer -= dt
    if (bigTurn && blinkPhase < 0 && blinkTimer > 0.4) blinkTimer = 0
    if (blinkTimer <= 0 && blinkPhase < 0) {
      blinkPhase = 0
      const double = Math.random() < 0.18
      blinkTimer = double ? 0.32 : p.blinkEvery * (0.45 + Math.random() * 1.1)
    }
    let amount = 0
    if (blinkPhase >= 0) {
      blinkPhase += dt
      // Close fast (70 ms), open slower (130 ms).
      amount = blinkPhase < 0.07 ? blinkPhase / 0.07 : Math.max(0, 1 - (blinkPhase - 0.07) / 0.13)
      if (blinkPhase > 0.2) blinkPhase = -1
    }
    for (const [mesh, index] of blinkTargets) mesh.morphTargetInfluences[index] = amount
  }

  // state: { time, walking, sleepy, look: {yaw, pitch} | null, greet: {style, progress} | null }
  function update(dt, rootQuat, state) {
    const { time, walking, sleepy, look, greet } = state
    restorer.begin()
    const energy = p.energy * (sleepy ? 0.55 : 1)
    const still = p.quirk === 'still'
    const fidget = p.quirk === 'fidget'

    idleWeight = damp(idleWeight, walking || greet ? 0 : 1, 3, dt)

    // Small random eye-and-head darts so the gaze is never frozen.
    saccadeTimer -= dt
    if (saccadeTimer <= 0) {
      saccadeTimer = (still ? 2.2 : 0.7) + Math.random() * (2.4 / energy)
      saccadeYaw = (Math.random() - 0.5) * (still ? 0.08 : 0.2)
      saccadePitch = (Math.random() - 0.5) * 0.08
    }

    // Idle habits.
    let quirkPitch = 0
    let quirkTurn = 0
    if (!walking && !greet && !look) {
      quirkTimer -= dt * (fidget ? 1.7 : 1) * energy
      if (quirkTimer <= 0 && quirkLeft <= 0) {
        quirkLeft = p.quirk === 'sky-gaze' ? 3.2 : 1.6
        quirkYaw = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.45)
        quirkTimer = (still ? 14 : 6) + Math.random() * 7
      }
    }
    if (quirkLeft > 0) {
      quirkLeft -= dt
      const k = bump(1 - quirkLeft / (p.quirk === 'sky-gaze' ? 3.2 : 1.6), 0, 1)
      if (p.quirk === 'sky-gaze') quirkPitch = -0.38 * k
      else if (p.quirk === 'scan' || p.quirk === 'fidget') quirkTurn = quirkYaw * k
      if (look || greet || walking) quirkLeft = 0
    }

    // Head look: split across neck and head, eased so it never snaps.
    const wantYaw = (look ? MathUtils.clamp(look.yaw, -1.05, 1.05) : quirkTurn) + saccadeYaw
    const wantPitch = (look ? MathUtils.clamp(look.pitch ?? 0, -0.3, 0.3) : quirkPitch) + saccadePitch + (sleepy ? 0.28 : 0)
    lookYaw = dampAngle(lookYaw, wantYaw, look ? 5 : 3, dt)
    lookPitch = damp(lookPitch, wantPitch, 4, dt)
    const bigTurn = Math.abs(lookYaw - lastLookYaw) > 0.9 * dt * 4
    lastLookYaw = lookYaw

    // Breathing and weight shifts, mostly while standing.
    const swayAmount = (still ? 0.3 : fidget ? 1.5 : 1) * idleWeight
    const t = time + seed
    const shift = Math.sin(t * 0.42 * energy) * 0.7 + Math.sin(t * 0.17 + 1.3) * 0.3
    const breath = Math.sin(t * 1.5 * (sleepy ? 0.7 : 1))
    const beat = p.quirk === 'beat-bob' ? Math.sin(t * Math.PI * 2 * 1.6) * 0.045 * idleWeight : 0

    // Greeting overlay.
    let greetSpine = 0
    let greetRoll = 0
    let greetHeadPitch = 0
    if (greet) {
      const g = greet.progress
      const style = greet.style
      const size = style === 'big-wave' ? 1.4 : style === 'small-wave' ? 0.6 : 1
      if (style === 'nod') {
        greetHeadPitch = 0.3 * bump(g, 0.08, 0.5) + 0.12 * bump(g, 0.5, 0.78)
      } else if (style === 'bow') {
        greetSpine = 0.42 * bump(g, 0.1, 0.85)
        greetHeadPitch = 0.16 * bump(g, 0.12, 0.8)
      } else {
        // Anticipation (a tiny lean back), then a friendly lean in with a head tilt.
        greetSpine = (-0.05 * bump(g, 0, 0.16) + 0.07 * bump(g, 0.12, 0.95)) * size
        greetRoll = 0.13 * bump(g, 0.1, 0.9) * size
      }
    }
    lean = damp(lean, greetSpine, 10, dt)

    const posture = -p.posture * 0.07 + (sleepy ? 0.08 : 0)
    rotateInCharacterFrame(bones.hips, rootQuat, 0, shift * 0.03 * swayAmount, shift * 0.035 * swayAmount)
    rotateInCharacterFrame(bones.spine, rootQuat, posture + lean * 0.6 + breath * 0.012, 0, -shift * 0.028 * swayAmount)
    rotateInCharacterFrame(bones.chest, rootQuat, lean * 0.4 + breath * 0.016, 0, 0)
    // With no neck bone (Wheatley's single eye), the head takes the whole turn.
    const headShare = bones.neck ? 0.6 : 1
    rotateInCharacterFrame(bones.neck, rootQuat, lookPitch * 0.35, lookYaw * 0.4, greetRoll * 0.4)
    rotateInCharacterFrame(
      bones.head,
      rootQuat,
      lookPitch * (bones.neck ? 0.65 : 1) + greetHeadPitch + beat - posture * 0.5,
      lookYaw * headShare,
      greetRoll * headShare + shift * 0.02 * swayAmount,
    )

    const wristWeight = greet ? 1 : walking ? 0.7 : 0.5
    for (const wrist of wrists) wrist.update(dt, wristWeight)
    restorer.end()
    blink(dt, bigTurn)
  }

  return { update, hasHead: Boolean(bones.head) }
}
