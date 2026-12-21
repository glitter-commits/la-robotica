import { Box3, DoubleSide, Group, InstancedMesh, Object3D, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { buildings, facePoint } from './places.js'
import { BRIDGE, CREEK, LOOP, onLane } from './lane-layout.js'

// Curated CC0 pieces from Kay Lousberg's KayKit packs (licences in models/props/licenses/):
// Furniture Bits 1.0, Mixed Bag 2, and Forest Nature Pack 1.0. Only the meshes placed
// below are packed into the three GLBs. The same mesh names dress the walk-in rooms
// in interiors.json (kaykit lists). Here they sit at town scale, on the ground.
const urls = import.meta.glob('../models/props/kaykit-*.glb', { import: 'default', query: '?url', eager: true })

const STAGE = 0.78

// out/lateral are metres from a building's front, the same frame as decor.js.
// yaw is extra radians on top of that facing. h is metres tall; span is the longer floor side.
const SETS = [
  {
    at: 'sesh',
    pieces: [
      { mesh: 'rug_rectangle_stripes_A', out: -1.5, lateral: 0, span: 2.15, lift: STAGE + 0.02, flat: true },
      { mesh: 'couch_pillows', out: -2.2, lateral: 0, h: 0.82, yaw: Math.PI, lift: STAGE },
      { mesh: 'table_low', out: -0.85, lateral: 0, h: 0.36, lift: STAGE },
      { mesh: 'chair_stool', out: -0.85, lateral: 1.25, h: 0.46, yaw: -Math.PI / 2, lift: STAGE },
      { mesh: 'chair_stool', out: -0.85, lateral: -1.25, h: 0.46, yaw: Math.PI / 2, lift: STAGE },
      { mesh: 'lamp_standing', out: -2.35, lateral: -1.35, h: 1.25, lift: STAGE },
      { mesh: 'cat_headphones_A', out: -0.85, lateral: -0.12, h: 0.24, yaw: 0.4, lift: STAGE + 0.36 },
      { mesh: 'handheld_console', out: -0.78, lateral: 0.2, h: 0.14, yaw: -0.5, lift: STAGE + 0.36 },
    ],
  },
  {
    at: 'record-shop',
    pieces: [
      { mesh: 'guitarcase', out: 3.5, lateral: -2.35, h: 1.12, yaw: 0.35 },
      { mesh: 'chair_stool', out: 3.15, lateral: -1.4, h: 0.48, yaw: 0.9 },
      { mesh: 'pictureframe_standing_A', out: 2.95, lateral: -2.75, h: 0.52, yaw: -0.25 },
    ],
  },
  {
    at: 'studio',
    pieces: [
      { mesh: 'gamer_chair_A', out: 4.35, lateral: 2.15, h: 1.15, yaw: Math.PI },
      { mesh: 'table_small', out: 3.65, lateral: 1.1, h: 0.72 },
      { mesh: 'cat_headphones_A', out: 3.65, lateral: 1.1, h: 0.26, lift: 0.74 },
    ],
  },
  {
    at: 'den',
    pieces: [
      { mesh: 'gamer_chair_A', out: 3.9, lateral: -1.65, h: 1.15, yaw: 0.5 },
      { mesh: 'table_small', out: 3.3, lateral: -0.5, h: 0.72 },
      { mesh: 'handheld_console', out: 3.3, lateral: -0.35, h: 0.16, lift: 0.74 },
      { mesh: 'cactus_small_A', out: 2.75, lateral: -1.75, h: 0.48 },
    ],
  },
  {
    at: 'cafe',
    pieces: [
      { mesh: 'table_medium', out: 2.0, lateral: 3.3, h: 0.74 },
      { mesh: 'chair_A', out: 2.0, lateral: 4.25, h: 0.92, yaw: -Math.PI / 2 },
      { mesh: 'chair_A', out: 2.7, lateral: 3.3, h: 0.92, yaw: Math.PI },
      { mesh: 'cactus_small_A', out: 1.5, lateral: 4.15, h: 0.48 },
    ],
  },
  {
    at: 'greenhouse',
    pieces: [
      { mesh: 'cactus_medium_A', out: 1.9, lateral: -2.2, h: 0.9 },
      { mesh: 'cactus_small_A', out: 1.5, lateral: -1.45, h: 0.5 },
    ],
  },
  {
    at: 'clinic',
    pieces: [
      { mesh: 'armchair_pillows', out: 3.6, lateral: 2.05, h: 0.95, yaw: Math.PI * 0.9 },
      { mesh: 'lamp_standing', out: 3.15, lateral: 3.25, h: 1.45 },
    ],
  },
  {
    at: 'townlink-desk',
    pieces: [
      { mesh: 'shelf_B_small_decorated', out: 4.2, lateral: 2.1, h: 1.12, yaw: Math.PI },
      { mesh: 'book_set', out: 3.55, lateral: 2.45, h: 0.26 },
      { mesh: 'chair_A', out: 3.95, lateral: 1.0, h: 0.92, yaw: -0.45 },
    ],
  },
  {
    at: 'nook',
    pieces: [
      { mesh: 'cabinet_small_decorated', out: 1.6, lateral: -2.15, h: 1.12, yaw: 0.4 },
      { mesh: 'lamp_table', out: 1.6, lateral: -2.15, h: 0.42, lift: 1.14 },
      { mesh: 'chair_stool', out: 1.55, lateral: -1.2, h: 0.48, yaw: -0.5 },
    ],
  },
  {
    at: 'records',
    pieces: [
      { mesh: 'rug_oval_A', out: 3.75, lateral: -1.65, span: 1.65, flat: true },
      { mesh: 'armchair_pillows', out: 3.55, lateral: -1.65, h: 0.95, yaw: Math.PI },
      { mesh: 'lamp_standing', out: 3.1, lateral: -2.55, h: 1.4 },
      { mesh: 'pictureframe_standing_A', out: 4.2, lateral: -2.4, h: 0.5, yaw: 0.35 },
    ],
  },
  {
    at: 'library',
    pieces: [
      { mesh: 'shelf_B_small_decorated', out: 4.4, lateral: 2.3, h: 1.12, yaw: 0.15 },
      { mesh: 'book_set', out: 3.75, lateral: 2.55, h: 0.24 },
    ],
  },
]

// World metres. Trees and bushes keep off the lane, the creek, and doorsteps.
const NATURE = [
  { mesh: 'Tree_1_A_Color1', x: 11.2, z: -38.2, h: 5.4, yaw: 0.4 },
  { mesh: 'Tree_2_A_Color1', x: 17.8, z: -40.0, h: 4.8, yaw: 1.7 },
  { mesh: 'Tree_4_A_Color1', x: 13.6, z: -43.2, h: 5.8, yaw: 2.4 },
  { mesh: 'Tree_1_A_Color1', x: 47.4, z: -48, h: 5.1, yaw: 0.2 },
  { mesh: 'Tree_2_A_Color1', x: 48.6, z: 14, h: 5.5, yaw: 1.1 },
  { mesh: 'Tree_4_A_Color1', x: 46.8, z: 36, h: 4.9, yaw: 2.2 },
  { mesh: 'Tree_1_A_Color1', x: -40.5, z: 20, h: 5.6, yaw: 0.8 },
  { mesh: 'Tree_2_A_Color1', x: -41.2, z: 10, h: 4.7, yaw: 3.1 },
  { mesh: 'Tree_4_A_Color1', x: -39.4, z: -8, h: 5.3, yaw: 1.5 },
  { mesh: 'Bush_2_D_Color1', x: 9.4, z: -36.6, h: 1.15, yaw: 0.6 },
  { mesh: 'Bush_2_A_Color1', x: 15.6, z: -37.4, h: 0.85, yaw: 1.2 },
  { mesh: 'Bush_3_A_Color1', x: 19.4, z: -41.6, h: 0.75, yaw: 2.1 },
  { mesh: 'Bush_2_D_Color1', x: 12.2, z: -45.4, h: 1.05, yaw: 0.3 },
  { mesh: 'Bush_2_A_Color1', x: 45.8, z: -46.2, h: 0.8, yaw: 1.4 },
  { mesh: 'Bush_3_A_Color1', x: 49.8, z: 16.4, h: 0.7, yaw: 0.5 },
  { mesh: 'Bush_2_D_Color1', x: 45.2, z: 34.2, h: 1.1, yaw: 2.6 },
  { mesh: 'Bush_2_A_Color1', x: -38.4, z: 18.2, h: 0.9, yaw: 0.9 },
  { mesh: 'Bush_3_A_Color1', x: -42.6, z: 8.2, h: 0.7, yaw: 1.8 },
  { mesh: 'Bush_2_D_Color1', x: -37.6, z: -6.4, h: 1.0, yaw: 0.4 },
  { mesh: 'Bush_2_A_Color1', x: -3.7, z: -18.6, h: 0.8, yaw: 0.2 },
  { mesh: 'Bush_3_A_Color1', x: 3.7, z: -17.4, h: 0.72, yaw: 1.1 },
  { mesh: 'Bush_2_D_Color1', x: 64.6, z: 7.4, h: 0.95, yaw: 0.7 },
  { mesh: 'Bush_2_A_Color1', x: 57.4, z: 6.6, h: 0.7, yaw: 2.2 },
  { mesh: 'Bush_3_A_Color1', x: 65.2, z: -3.0, h: 0.68, yaw: 1.3 },
  { mesh: 'Bush_2_A_Color1', x: 58.6, z: 1.4, h: 0.62, yaw: 0.5 },
  { mesh: 'Grass_1_A_Singlesided_Color1', x: 10.6, z: -36.2, h: 0.38, yaw: 0.4 },
  { mesh: 'Grass_2_B_Singlesided_Color1', x: 16.8, z: -38.8, h: 0.42, yaw: 1.6 },
  { mesh: 'Grass_1_A_Singlesided_Color1', x: 14.8, z: -44.6, h: 0.34, yaw: 2.4 },
  { mesh: 'Grass_2_B_Singlesided_Color1', x: 18.8, z: -39.2, h: 0.4, yaw: 0.8 },
  { mesh: 'Grass_1_A_Singlesided_Color1', x: 46.2, z: -49.4, h: 0.36, yaw: 0.2 },
  { mesh: 'Grass_2_B_Singlesided_Color1', x: 49.4, z: 12.6, h: 0.4, yaw: 1.9 },
  { mesh: 'Grass_1_A_Singlesided_Color1', x: 45.6, z: 37.4, h: 0.32, yaw: 2.7 },
  { mesh: 'Grass_2_B_Singlesided_Color1', x: -39.2, z: 21.6, h: 0.44, yaw: 0.6 },
  { mesh: 'Grass_1_A_Singlesided_Color1', x: -42.4, z: 11.4, h: 0.34, yaw: 1.5 },
  { mesh: 'Grass_2_B_Singlesided_Color1', x: -38.2, z: -9.6, h: 0.4, yaw: 2.1 },
  { mesh: 'Grass_1_A_Singlesided_Color1', x: 63.2, z: 6.2, h: 0.3, yaw: 0.3 },
  { mesh: 'Grass_2_B_Singlesided_Color1', x: 59.4, z: 7.8, h: 0.36, yaw: 1.2 },
  { mesh: 'Grass_1_A_Singlesided_Color1', x: 66.4, z: -1.6, h: 0.28, yaw: 2.0 },
  { mesh: 'Grass_2_B_Singlesided_Color1', x: 60.8, z: 2.6, h: 0.34, yaw: 0.7 },
  { mesh: 'Grass_1_A_Singlesided_Color1', x: -2.4, z: -20.2, h: 0.32, yaw: 0.5 },
  { mesh: 'Grass_2_B_Singlesided_Color1', x: 2.6, z: -19.4, h: 0.36, yaw: 1.4 },
  { mesh: 'Rock_1_A_Color1', x: 38.55, z: -36, h: 0.55, yaw: 0.4 },
  { mesh: 'Rock_2_A_Color1', x: 38.7, z: -34.2, h: 0.32, yaw: 1.2 },
  { mesh: 'Rock_1_A_Color1', x: 38.6, z: -10, h: 0.48, yaw: 2.1 },
  { mesh: 'Rock_2_A_Color1', x: 38.85, z: 16, h: 0.34, yaw: 0.6 },
  { mesh: 'Rock_1_A_Color1', x: 43.15, z: -46, h: 0.52, yaw: 1.7 },
  { mesh: 'Rock_2_A_Color1', x: 43.05, z: 10, h: 0.3, yaw: 0.3 },
  { mesh: 'Rock_1_A_Color1', x: 43.25, z: 32, h: 0.46, yaw: 2.4 },
  { mesh: 'Rock_2_A_Color1', x: 38.5, z: 34, h: 0.28, yaw: 1.1 },
]

const SOLID = new Set([
  'couch_pillows',
  'armchair_pillows',
  'table_low',
  'table_medium',
  'table_small',
  'chair_A',
  'chair_stool',
  'lamp_standing',
  'shelf_B_small_decorated',
  'cabinet_small_decorated',
  'cactus_medium_A',
  'gamer_chair_A',
  'guitarcase',
])

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)

function rememberBox(obstacles, object) {
  object.updateWorldMatrix(true, true)
  const bounds = new Box3().setFromObject(object)
  if (bounds.isEmpty()) return
  obstacles.push({
    minX: bounds.min.x,
    maxX: bounds.max.x,
    minZ: bounds.min.z,
    maxZ: bounds.max.z,
    h: Math.max(0.35, bounds.max.y),
  })
}

function fits(x, z, pad) {
  if (Math.hypot(x, z) < 8.5) return false
  if (onLane(x, z, pad)) return false
  if (x > CREEK.x0 - 0.15 && x < CREEK.x1 + 0.15 && (z < BRIDGE.z0 - 0.4 || z > BRIDGE.z1 + 0.4)) return false
  const u = (x - LOOP.x) / LOOP.a
  const v = (z - LOOP.z) / LOOP.b
  const ring = Math.hypot(u, v)
  if (ring > 0.8 && ring < 1.18) return false
  return !buildings.some((building) => {
    const dx = Math.abs(x - building.x) - building.w / 2
    const dz = Math.abs(z - building.z) - building.d / 2
    const gap = dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz)
    return gap < pad
  })
}

function fitted(source, spec) {
  const inner = new Group()
  inner.add(source.clone(true))
  inner.rotation.y = spec.yaw || 0
  inner.updateWorldMatrix(true, true)
  const raw = new Box3().setFromObject(inner)
  const size = raw.getSize(new Vector3())
  const basis = spec.span ? Math.max(size.x, size.z) : size.y
  const scale = basis > 1e-4 ? (spec.span || spec.h) / basis : 1
  inner.scale.setScalar(scale)
  inner.updateWorldMatrix(true, true)
  const box = new Box3().setFromObject(inner)
  const center = box.getCenter(new Vector3())
  inner.position.set(-center.x, -box.min.y, -center.z)
  const holder = new Group()
  holder.name = `kaykit-${spec.mesh}`
  holder.add(inner)
  holder.position.y = spec.lift || 0
  const solid = SOLID.has(spec.mesh) && !spec.flat
  holder.traverse((child) => {
    if (!child.isMesh) return
    child.castShadow = solid
    child.receiveShadow = true
    if (spec.flat) {
      child.material = child.material.clone()
      child.material.polygonOffset = true
      child.material.polygonOffsetFactor = -2
      child.material.polygonOffsetUnits = -2
    }
  })
  return holder
}

function bakedMesh(node) {
  const meshes = []
  node.traverse((child) => {
    if (child.isMesh) meshes.push(child)
  })
  if (meshes.length !== 1) throw new Error(`${node.name} should be one mesh`)
  const mesh = meshes[0]
  const geo = mesh.geometry.clone()
  node.updateWorldMatrix(true, true)
  geo.applyMatrix4(mesh.matrixWorld)
  geo.computeBoundingBox()
  const box = geo.boundingBox
  const cx = (box.min.x + box.max.x) / 2
  const cz = (box.min.z + box.max.z) / 2
  geo.translate(-cx, -box.min.y, -cz)
  geo.computeBoundingBox()
  const fitted = geo.boundingBox
  const material = mesh.material
  material.side = DoubleSide
  material.roughness = Math.max(material.roughness ?? 0.6, 0.55)
  return {
    geo,
    material,
    height: Math.max(0.001, fitted.max.y - fitted.min.y),
    radius: Math.max(fitted.max.x, fitted.max.z),
  }
}

function plantNature(library, root, obstacles) {
  const byMesh = new Map()
  let skipped = 0
  for (const spot of NATURE) {
    const pad = spot.mesh.startsWith('Tree') ? 1.6 : spot.mesh.startsWith('Bush') ? 0.7 : 0.35
    if (!fits(spot.x, spot.z, pad)) {
      skipped += 1
      console.warn('KayKit kept off a path', spot.mesh, spot.x.toFixed(1), spot.z.toFixed(1))
      continue
    }
    const list = byMesh.get(spot.mesh) ?? []
    list.push(spot)
    byMesh.set(spot.mesh, list)
  }
  const dummy = new Object3D()
  let placed = 0
  for (const [name, spots] of byMesh) {
    const node = library.getObjectByName(name)
    if (!node) throw new Error(`Missing KayKit mesh ${name}`)
    const baked = bakedMesh(node)
    const batch = new InstancedMesh(baked.geo, baked.material, spots.length)
    batch.name = `kaykit-${name}`
    spots.forEach((spot, index) => {
      const scale = spot.h / baked.height
      dummy.position.set(spot.x, 0, spot.z)
      dummy.rotation.set(0, spot.yaw || 0, 0)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      batch.setMatrixAt(index, dummy.matrix)
      // Trunks and rocks block the feet. Canopies and grass do not, so a path can pass under a tree.
      const block = name.startsWith('Tree') ? 0.32 : name.startsWith('Rock_1') ? baked.radius * scale : name.startsWith('Bush_2_D') ? 0.35 : 0
      if (block > 0) {
        obstacles.push({
          minX: spot.x - block,
          maxX: spot.x + block,
          minZ: spot.z - block,
          maxZ: spot.z + block,
          h: name.startsWith('Tree') ? spot.h * 0.45 : spot.h,
        })
      }
    })
    batch.instanceMatrix.needsUpdate = true
    batch.computeBoundingSphere()
    batch.castShadow = !name.startsWith('Grass')
    batch.receiveShadow = true
    root.add(batch)
    placed += spots.length
  }
  return { placed, skipped }
}

function placeSets(library, root, obstacles) {
  let placed = 0
  for (const set of SETS) {
    const building = buildings.find((item) => item.id === set.at)
    if (!building) throw new Error(`Missing building ${set.at}`)
    for (const spec of set.pieces) {
      const source = library.getObjectByName(spec.mesh)
      if (!source) throw new Error(`Missing KayKit mesh ${spec.mesh}`)
      const holder = fitted(source, spec)
      const point = facePoint(building, spec.out, spec.lateral)
      holder.position.x = point.x
      holder.position.z = point.z
      holder.rotation.y = point.rot
      root.add(holder)
      if (SOLID.has(spec.mesh)) rememberBox(obstacles, holder)
      const blocked = buildings.some((other) => {
        if (other.id === building.id) return false
        return Math.abs(point.x - other.x) < other.w / 2 && Math.abs(point.z - other.z) < other.d / 2
      })
      if (blocked || (spec.out > 0 && onLane(point.x, point.z, 0.4))) {
        console.warn('KayKit prop sits on a path or in another building', spec.mesh, set.at)
      }
      placed += 1
    }
  }
  return placed
}

export async function dressKaykit(scene, obstacles) {
  const root = new Group()
  root.name = 'kaykit'
  scene.add(root)
  const library = new Group()
  await Promise.all(
    Object.values(urls).map(async (url) => {
      const gltf = await loader.loadAsync(url)
      for (const child of [...gltf.scene.children]) library.add(child)
    }),
  )
  const props = placeSets(library, root, obstacles)
  const plants = plantNature(library, root, obstacles)
  const detail = { props, plants: plants.placed, skipped: plants.skipped }
  console.info(`KayKit placed ${props} props and ${plants.placed} plants`)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('larobotica:kaykit', { detail }))
  }
  return { root, ...detail }
}

// ?look=sesh jumps Nova to a dressed building so the new props can be framed.
// ?look=grove, creek or green frames the planted stands.
export function applyLook(player) {
  if (typeof window === 'undefined') return
  const look = new URLSearchParams(window.location.search).get('look')
  if (!look) return
  const named = {
    grove: { x: 14, z: -34, faceX: 14, faceZ: -42 },
    creek: { x: 44.2, z: -40, faceX: 47.4, faceZ: -48 },
    green: { x: 62, z: 1.5, faceX: 64.6, faceZ: 7.4 },
  }
  const spot = named[look]
  if (spot) {
    player.group.position.set(spot.x, 0, spot.z)
    player.face(Math.atan2(spot.faceX - spot.x, spot.faceZ - spot.z))
    return
  }
  const building = buildings.find((item) => item.id === look)
  if (!building) return
  const point = facePoint(building, 8.5, 1.6)
  player.group.position.set(point.x, 0, point.z)
  player.face(point.rot + Math.PI)
}
