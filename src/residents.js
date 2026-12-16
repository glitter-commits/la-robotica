import { CapsuleGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { palette } from './palette.js'
import { makeLabel } from './labels.js'

// One GLB per resident: models/residents/<id>.glb
// 1 unit = 1 metre, origin between the feet, facing +Z.
const modelUrls = import.meta.glob('../models/residents/*.glb', {
  import: 'default',
  query: '?url',
  eager: true,
})

const loader = new GLTFLoader()

export const PLAYER_ID = 'nova-kandy'

export const npcPlacements = [
  {
    id: 'ruby-da-cherry',
    name: 'Ruby da Cherry',
    position: [-3.35, 0, 2.7],
    facing: Math.atan2(3.35, -2.7),
  },
]

export function modelUrlFor(id) {
  const entry = Object.entries(modelUrls).find(([path]) => path.endsWith(`/${id}.glb`))
  return entry ? entry[1] : null
}

export function prepareModel(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return
    obj.frustumCulled = false
  })
}

export async function loadResidentModel(id) {
  const url = modelUrlFor(id)
  if (!url) return null
  try {
    const gltf = await loader.loadAsync(url)
    prepareModel(gltf.scene)
    return gltf
  } catch (error) {
    console.warn(`Could not load resident ${id}`, error)
    return null
  }
}

const down = new Vector3(0, -1, 0)
const localUp = new Vector3(0, 1, 0)

export function relaxHorizontalArms(root) {
  root.updateWorldMatrix(true, true)
  for (const name of ['leftUpperArm', 'rightUpperArm']) {
    const bone = root.getObjectByName(name)
    if (!bone?.parent) continue
    const armDir = localUp.clone().applyQuaternion(bone.getWorldQuaternion(new Quaternion())).normalize()
    if (Math.abs(armDir.y) > 0.45) continue
    const axis = new Vector3().crossVectors(armDir, down)
    if (axis.lengthSq() < 1e-5) continue
    axis.normalize()
    const towardDown = Math.acos(Math.min(1, Math.max(-1, armDir.dot(down))))
    const angle = Math.min(towardDown * 0.72, 1.15)
    const worldDelta = new Quaternion().setFromAxisAngle(axis, angle)
    const parentWorld = bone.parent.getWorldQuaternion(new Quaternion())
    const currentWorld = bone.getWorldQuaternion(new Quaternion())
    bone.quaternion.copy(parentWorld.invert()).multiply(worldDelta.multiply(currentWorld))
  }
}

export function createPlaceholder(name, height = 1.7) {
  const group = new Group()
  const body = new Mesh(
    new CapsuleGeometry(0.26, Math.max(0.4, height - 0.52), 4, 10),
    new MeshStandardMaterial({
      color: palette.grove,
      roughness: 0.55,
      metalness: 0.04,
    }),
  )
  body.position.y = height / 2
  group.add(body)
  const label = makeLabel(name)
  label.position.y = height + 0.35
  group.add(label)
  return group
}
