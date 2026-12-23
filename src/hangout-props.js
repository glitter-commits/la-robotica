import { Box3, Group, Vector3 } from 'three'
import { cloneScene, loadGltf } from './model-loader.js'
import { buildings, facePoint } from './places.js'

// Food and a small furniture cluster at dining and hangout spots. Packs stay whole
// so we do not have to split unnamed meshes. They load after the residents, with decor.
const urls = import.meta.glob(
  [
    '../models/props/food-large-meal.glb',
    '../models/props/food-sandwich-assembly.glb',
    '../models/props/cookie-pack.glb',
    '../models/props/tiny-living-pack.glb',
    '../models/props/homestuff-1.glb',
  ],
  { import: 'default', query: '?url', eager: true },
)

const SETS = [
  { id: 'food-large-meal', at: 'cafe', out: 1.6, lateral: -2.4, size: 1.15 },
  { id: 'food-sandwich-assembly', at: 'cafe', out: 1.7, lateral: 2.2, size: 0.95 },
  { id: 'cookie-pack', at: 'sesh', out: 2.4, lateral: 2.6, size: 0.85 },
  { id: 'tiny-living-pack', at: 'sesh', out: 3.1, lateral: -3.4, size: 2.4 },
  { id: 'homestuff-1', at: 'record-shop', out: 2.8, lateral: 2.5, size: 1.6 },
]

function findBuilding(id) {
  return buildings.find((building) => building.id === id)
}

function fitToSize(object, size) {
  const box = new Box3().setFromObject(object)
  const dims = box.getSize(new Vector3())
  const span = Math.max(dims.x, dims.z, 0.001)
  object.scale.multiplyScalar(size / span)
  object.updateWorldMatrix(true, true)
  const fitted = new Box3().setFromObject(object)
  const centre = fitted.getCenter(new Vector3())
  object.position.x -= centre.x
  object.position.z -= centre.z
  object.position.y -= fitted.min.y
}

async function placeOne(spec, root) {
  const url = urls[`../models/props/${spec.id}.glb`]
  const building = findBuilding(spec.at)
  if (!url || !building) throw new Error(`Missing ${spec.id} or ${spec.at}`)
  const gltf = await loadGltf(url)
  const model = cloneScene(gltf)
  model.traverse((child) => {
    if (!child.isMesh) return
    child.castShadow = true
    child.receiveShadow = true
  })
  const holder = new Group()
  holder.name = `hangout-${spec.id}`
  const inner = new Group()
  inner.add(model)
  fitToSize(inner, spec.size)
  holder.add(inner)
  const point = facePoint(building, spec.out, spec.lateral)
  holder.position.set(point.x, 0, point.z)
  holder.rotation.y = point.rot
  root.add(holder)
}

export async function dressHangouts(scene) {
  const root = new Group()
  root.name = 'hangout-props'
  scene.add(root)
  await Promise.all(SETS.map((spec) => placeOne(spec, root).catch((error) => console.warn('Could not place', spec.id, error))))
  return root
}
