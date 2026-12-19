import fs from 'node:fs'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
import { axesFromStick } from '../src/input.js'
import { cameraRelativeWish } from '../src/player.js'
import { WORLD_LIMIT, buildingGap, buildings } from '../src/places.js'
import { calmSkirtSprings, poseRelaxedArms, settleSprings, stepVrm } from '../src/vrm-pose.js'

const failures = []

function expect(condition, message) {
  if (!condition) failures.push(message)
}

function cameraBasis(yaw) {
  const camera = new PerspectiveCamera(46, 1, 0.1, 220)
  camera.position.set(-Math.sin(yaw) * 6.8, 3.15, -Math.cos(yaw) * 6.8)
  camera.up.set(0, 1, 0)
  camera.lookAt(0, 1.4, 0)
  camera.updateMatrixWorld(true)
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
  right.y = 0
  right.normalize()
  const forward = new Vector3()
  camera.getWorldDirection(forward)
  forward.y = 0
  forward.normalize()
  return { right, forward }
}

const wish = new Vector3()
for (const yaw of [0, 0.6, 1.57, 2.4, -1.2, Math.PI]) {
  const { right, forward } = cameraBasis(yaw)
  cameraRelativeWish(yaw, 1, 0, wish).normalize()
  expect(wish.dot(right) > 0.98, `D should move screen-right at yaw ${yaw.toFixed(2)} (dot ${wish.dot(right).toFixed(3)})`)
  cameraRelativeWish(yaw, -1, 0, wish).normalize()
  expect(wish.dot(right) < -0.98, `A should move screen-left at yaw ${yaw.toFixed(2)}`)
  cameraRelativeWish(yaw, 0, 1, wish).normalize()
  expect(wish.dot(forward) > 0.98, `W should move away from the camera at yaw ${yaw.toFixed(2)}`)
  cameraRelativeWish(yaw, 0, -1, wish).normalize()
  expect(wish.dot(forward) < -0.98, `S should move toward the camera at yaw ${yaw.toFixed(2)}`)
}

const stickRight = axesFromStick(0.8, 0)
const stickLeft = axesFromStick(-0.75, 0.1)
const stickUp = axesFromStick(0, -1)
const stickDown = axesFromStick(0.05, 0.9)
expect(stickRight.x > 0 && stickRight.z === 0, 'joystick right is +x')
expect(stickLeft.x < 0, 'joystick left is -x')
expect(stickUp.z > 0 && stickUp.x === 0, 'joystick up is +z, away from the camera')
expect(stickDown.z < 0, 'joystick down is -z, toward the camera')
expect(axesFromStick(0.05, 0.05).x === 0, 'joystick deadzone stays still')

let narrowest = Infinity
let narrowPair = ''
for (let i = 0; i < buildings.length; i += 1) {
  for (let j = i + 1; j < buildings.length; j += 1) {
    const gap = buildingGap(buildings[i], buildings[j])
    if (gap < narrowest) {
      narrowest = gap
      narrowPair = `${buildings[i].id} / ${buildings[j].id}`
    }
    expect(gap >= 6, `${buildings[i].id} and ${buildings[j].id} are only ${gap.toFixed(2)}m apart`)
  }
  const reach = Math.max(
    Math.abs(buildings[i].x) + buildings[i].w / 2,
    Math.abs(buildings[i].z) + buildings[i].d / 2,
  )
  expect(reach < WORLD_LIMIT - 3, `${buildings[i].id} extends to ${reach.toFixed(1)}, inside the world limit`)
}
const oldSpan = 33
const xs = buildings.flatMap((building) => [building.x - building.w / 2, building.x + building.w / 2])
const span = Math.max(...xs) - Math.min(...xs)
expect(span / oldSpan >= 1.8 && span / oldSpan <= 2.2, `town width ${span.toFixed(1)} is ${ (span / oldSpan).toFixed(2) }x the old footprint`)

const fileUrl = new URL('../models/residents/nyx.vrm', import.meta.url)

class FakeImage {
  constructor() {
    this.width = 4
    this.height = 4
  }
  set src(_value) {
    queueMicrotask(() => this.onload?.())
  }
  addEventListener(type, fn) {
    if (type === 'load') this.onload = fn
  }
  removeEventListener() {}
}
globalThis.self = globalThis
globalThis.URL = { createObjectURL: () => 'blob:fake', revokeObjectURL: () => {} }
globalThis.webkitURL = globalThis.URL
globalThis.document = {
  createElementNS: () => new FakeImage(),
  createElement: () => new FakeImage(),
}

const loader = new GLTFLoader()
loader.register((parser) => new VRMLoaderPlugin(parser))
const buf = fs.readFileSync(fileUrl)
const gltf = await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '')
const vrm = gltf.userData.vrm
VRMUtils.rotateVRM0(vrm)
const scene = vrm.scene
const bounds = new Box3().setFromObject(scene)
scene.scale.multiplyScalar(1.7 / (bounds.max.y - bounds.min.y))
scene.updateWorldMatrix(true, true)
const fitted = new Box3().setFromObject(scene)
scene.position.y -= fitted.min.y
scene.position.x = 30
scene.position.z = 12
const calmed = calmSkirtSprings(vrm)
expect(calmed > 0, 'Nyx skirt springs should be calmed')
for (const joint of vrm.springBoneManager.joints) {
  if (!/skirt/i.test(joint.bone.name)) continue
  expect(joint.settings.dragForce >= 0.86, `${joint.bone.name} drag is ${joint.settings.dragForce}`)
  expect(joint.settings.stiffness >= 1.35, `${joint.bone.name} stiffness is ${joint.settings.stiffness}`)
}
poseRelaxedArms(vrm, 0)
settleSprings(vrm)
for (let i = 0; i < 120; i += 1) {
  scene.rotation.y = Math.sin(i / 18) * 0.45
  stepVrm(vrm, i === 40 ? 0.5 : 1 / 50, i / 60)
}
scene.rotation.y = 0
scene.updateWorldMatrix(true, true)
const human = vrm.humanoid
const leftShoulder = new Vector3()
const leftHand = new Vector3()
const rightShoulder = new Vector3()
const rightHand = new Vector3()
human.getRawBoneNode('leftUpperArm').getWorldPosition(leftShoulder)
human.getRawBoneNode('leftHand').getWorldPosition(leftHand)
human.getRawBoneNode('rightUpperArm').getWorldPosition(rightShoulder)
human.getRawBoneNode('rightHand').getWorldPosition(rightHand)
expect(leftHand.y < leftShoulder.y - 0.25, `left hand should hang below the shoulder (${leftHand.y.toFixed(2)} vs ${leftShoulder.y.toFixed(2)})`)
expect(rightHand.y < rightShoulder.y - 0.25, 'right hand should hang below the shoulder')
expect(Math.abs(leftHand.x - rightHand.x) < 0.7, `arms should not stick out in a T-pose (span ${Math.abs(leftHand.x - rightHand.x).toFixed(2)})`)
const hips = new Vector3()
human.getRawBoneNode('hips').getWorldPosition(hips)
let hemY = Infinity
for (const joint of vrm.springBoneManager.joints) {
  if (!/SkirtFront2_end|SkirtBack2_end|SkirtSide2_end/i.test(joint.bone.name)) continue
  const point = new Vector3()
  joint.bone.getWorldPosition(point)
  hemY = Math.min(hemY, point.y - hips.y)
}
expect(hemY < -0.2, `skirt hem should hang below the hips (relative y ${hemY.toFixed(3)})`)

// Optional house looks in lantern-lane.json (villa pack): known style, light hex tint, boolean mirror.
const lane = JSON.parse(fs.readFileSync(import.meta.dirname + '/../src/data/lantern-lane.json', 'utf8'))
for (const home of lane.homes) {
  if (home.style === undefined) continue
  expect(lane.styles.choices.includes(home.style), `${home.id}: unknown house style ${home.style}`)
  expect(home.tint === undefined || /^#[0-9a-f]{6}$/i.test(home.tint), `${home.id}: tint should be #rrggbb`)
  expect(home.mirror === undefined || typeof home.mirror === 'boolean', `${home.id}: mirror should be true or false`)
}

if (failures.length) {
  console.error(failures.join('\n'))
  console.error(`narrowest gap: ${narrowPair} ${narrowest.toFixed(2)}m, width x${(span / oldSpan).toFixed(2)}`)
  process.exit(1)
}
console.log(`town checks passed (narrowest gap ${narrowPair} ${narrowest.toFixed(2)}m, width x${(span / oldSpan).toFixed(2)}, skirt joints ${calmed})`)
