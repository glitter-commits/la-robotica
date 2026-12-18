import { AnimationMixer, Box3, BoxGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { buildings, facePoint } from './places.js'

// Extra set pieces from Ruby's Sketchfab finds (18/12/2026). Credits are in public/credits.html.
// Each model was slimmed for the web (meshopt + WebP) and loads after the town, so none of
// them hold up the first frame. Spots are measured from a building's front, like the garden:
// out = metres in front of the building, lateral = metres along its face.
const urls = import.meta.glob('../models/decor/*.glb', { import: 'default', query: '?url', eager: true })

export const DECOR = [
  // Walter's Observatory: the deep-space skybox becomes a slowly turning star dome over the tower.
  { id: 'space-dome', at: 'observatory', out: -2.1, lateral: 0, y: 5.6, size: 4.4, fit: 'height', spin: 0.05, dome: true },
  { id: 'the-eternal', at: 'observatory', out: 1.6, lateral: -3.2, y: 2.6, size: 1.6, fit: 'height', nightOnly: true, bob: true },
  { id: 'crystals', at: 'observatory', out: 1.4, lateral: 3.0, size: 1.5, collide: true },
  { id: 'enchanted-forest', at: 'observatory', out: 4.4, lateral: 4.6, size: 4.2, collide: true },
  // Adore's greenhouse side of town.
  { id: 'well', at: 'greenhouse', out: 3.4, lateral: 3.6, size: 1.9, fit: 'height', collide: true },
  { id: 'mushrooms', at: 'greenhouse', out: 1.0, lateral: 4.2, size: 1.4 },
  { id: 'village-props', at: 'greenhouse', out: 4.6, lateral: -8.6, size: 4.8, collide: true },
  // Sesh chill spot gets a little nature island.
  { id: 'nature-diorama', at: 'sesh', out: 3.6, lateral: -5.2, size: 3.6, collide: true },
  // Dr House's clinic: the alchemist's workshop as a back-room set beside it.
  { id: 'alchemist-workshop', at: 'clinic', out: 1.4, lateral: 4.6, size: 3.6, collide: true },
  // Gwenyth's repair shop: a cottage next door.
  { id: 'medieval-house', at: 'nook', out: 1.6, lateral: -5.6, size: 4.8, collide: true, hide: /^(Plane|Sphere)/ },
  // Internet cafe: a cake stand on a little table.
  { id: 'cakes', at: 'cafe', out: 1.3, lateral: 2.9, size: 1.1, table: true, collide: true },
]

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)

function fitToSize(object, size, fit) {
  const box = new Box3().setFromObject(object)
  const dims = box.getSize(new Vector3())
  const span = fit === 'height' ? dims.y : Math.max(dims.x, dims.z)
  const scale = span > 0 ? size / span : 1
  object.scale.multiplyScalar(scale)
  object.updateWorldMatrix(true, true)
  const fitted = new Box3().setFromObject(object)
  const centre = fitted.getCenter(new Vector3())
  object.position.x -= centre.x
  object.position.z -= centre.z
  object.position.y -= fitted.min.y
}

function rememberBox(obstacles, object) {
  object.updateWorldMatrix(true, true)
  const bounds = new Box3().setFromObject(object)
  if (bounds.isEmpty()) return
  obstacles.push({ minX: bounds.min.x, maxX: bounds.max.x, minZ: bounds.min.z, maxZ: bounds.max.z, h: Math.max(0.4, bounds.max.y) })
}

function findBuilding(id) {
  return buildings.find((building) => building.id === id)
}

async function placeOne(spec, root, obstacles, live) {
  const url = urls[`../models/decor/${spec.id}.glb`]
  const building = findBuilding(spec.at)
  if (!url || !building) throw new Error(`Missing ${spec.id} or ${spec.at}`)
  const gltf = await loader.loadAsync(url)
  const model = gltf.scene
  if (spec.hide) {
    const hidden = []
    model.traverse((child) => {
      if (spec.hide.test(child.name)) hidden.push(child)
    })
    for (const child of hidden) child.removeFromParent()
  }
  model.traverse((child) => {
    if (!child.isMesh) return
    if (/ground/i.test(child.name)) child.visible = false
    if (spec.dome) {
      child.material.side = DoubleSide
      child.material.fog = false
    } else {
      child.castShadow = true
      child.receiveShadow = true
    }
  })

  const holder = new Group()
  holder.name = `decor-${spec.id}`
  const inner = new Group()
  inner.add(model)
  fitToSize(inner, spec.size, spec.fit)
  holder.add(inner)

  let lift = spec.y ?? 0
  if (spec.table) {
    const table = new Mesh(new BoxGeometry(1.3, 0.75, 0.8), new MeshStandardMaterial({ color: 0x6b4a3a, roughness: 0.8 }))
    table.position.y = 0.375
    table.castShadow = true
    table.receiveShadow = true
    holder.add(table)
    inner.position.y += 0.75
  }

  const point = facePoint(building, spec.out, spec.lateral)
  holder.position.set(point.x, lift, point.z)
  holder.rotation.y = point.rot
  root.add(holder)
  if (spec.collide) rememberBox(obstacles, holder)

  const entry = { spec, holder, baseY: lift, mixer: null }
  if (gltf.animations.length) {
    entry.mixer = new AnimationMixer(model)
    for (const clip of gltf.animations) entry.mixer.clipAction(clip).play()
  }
  live.push(entry)
}

export async function dressTown(scene, obstacles) {
  const root = new Group()
  root.name = 'town-decor'
  scene.add(root)
  const live = []
  let time = 0
  await Promise.all(
    DECOR.map((spec) => placeOne(spec, root, obstacles, live).catch((error) => console.warn('Could not place', spec.id, error))),
  )
  return {
    root,
    update(dt, cycleInfo) {
      time += dt
      for (const entry of live) {
        entry.mixer?.update(dt)
        const { spec, holder } = entry
        if (spec.spin) holder.rotation.y += spec.spin * dt
        if (spec.bob) holder.position.y = entry.baseY + Math.sin(time * 1.3) * 0.18
        if (spec.nightOnly) holder.visible = (cycleInfo?.nightAmount ?? 0) > 0.05 || cycleInfo?.block === 'night'
      }
    },
  }
}
