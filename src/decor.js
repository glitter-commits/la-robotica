import { AnimationMixer, Box3, BoxGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { CREEK, HOUSE_COUNT, LANE, housePlot, onEllipse } from './lane-layout.js'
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
  // West paddock, clear of the village fronts, the lane, the creek and Lantern Loop.
  // The neon city sits north; the town block sits south, with a gap between them.
  {
    id: 'cybercity-2099',
    x: -60,
    z: 18,
    rot: 0.25,
    size: 16,
    collide: true,
    hide: /^Terrain_base/,
    seat: /Terrain_Terrain/,
    glow: true,
  },
  {
    id: 'european-town-block',
    x: -58,
    z: -1,
    rot: -0.2,
    size: 15,
    collide: true,
    trimGround: true,
  },
  // Village outskirts south of the lane, clear of the plaza, creek and Loop.
  { id: 'village-buildings', x: -24, z: -56, rot: 0.2, size: 14, collide: true },
  { id: 'hand-painted-shop', x: -6, z: -54, rot: 0.05, size: 7.4, collide: true },
  { id: 'medieval-houses-pack', x: 18, z: -56, rot: -0.15, size: 11, collide: true },
]

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)

function fitToSize(object, size, fit, seat) {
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
  // A buried slab would lift the streets. Seat on the named ground mesh instead.
  let ground = fitted.min.y
  if (seat) {
    let seatY = null
    object.traverse((child) => {
      if (!child.isMesh || !seat.test(child.name)) return
      const meshBox = new Box3().setFromObject(child)
      if (meshBox.isEmpty()) return
      seatY = seatY === null ? meshBox.min.y : Math.min(seatY, meshBox.min.y)
    })
    if (seatY !== null) ground = seatY
  }
  object.position.y -= ground
}

function trimBottomCards(object) {
  object.updateWorldMatrix(true, true)
  const cards = []
  let minY = Infinity
  let maxY = -Infinity
  object.traverse((child) => {
    if (!child.isMesh) return
    const box = new Box3().setFromObject(child)
    if (box.isEmpty()) return
    minY = Math.min(minY, box.min.y)
    maxY = Math.max(maxY, box.max.y)
    cards.push({ child, box })
  })
  const span = Math.max(1, maxY - minY)
  const hidden = []
  for (const { child, box } of cards) {
    const height = box.max.y - box.min.y
    const wide = Math.max(box.max.x - box.min.x, box.max.z - box.min.z)
    if (height < span * 0.0005 && box.min.y <= minY + span * 0.004 && wide > span * 0.4) hidden.push(child)
  }
  for (const child of hidden) child.removeFromParent()
}

function warmNeon(object) {
  object.traverse((child) => {
    if (!child.isMesh) return
    const list = Array.isArray(child.material) ? child.material : [child.material]
    for (const material of list) {
      if (!material?.emissive) continue
      const sum = material.emissive.r + material.emissive.g + material.emissive.b
      if (sum < 0.04) continue
      material.emissiveIntensity = Math.max(material.emissiveIntensity ?? 1, 1.6)
    }
  })
}

function blocksTown(bounds) {
  const pad = 1.4
  const inside = (x, z) => x > bounds.min.x - pad && x < bounds.max.x + pad && z > bounds.min.z - pad && z < bounds.max.z + pad
  const pts = LANE.points
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [ax, az] = pts[i]
    const [bx, bz] = pts[i + 1]
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)))
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps
      if (inside(ax + (bx - ax) * t, az + (bz - az) * t)) return 'the lane'
    }
  }
  if (bounds.max.x > CREEK.x0 - pad && bounds.min.x < CREEK.x1 + pad) return 'the creek'
  for (let i = 0; i < 48; i += 1) {
    const spot = onEllipse((i / 48) * Math.PI * 2, 0)
    if (inside(spot.x, spot.z)) return 'the ring road'
  }
  for (let n = 1; n <= HOUSE_COUNT; n += 1) {
    const plot = housePlot(n)
    if (inside(plot.x, plot.z)) return 'a Loop house'
  }
  for (const building of buildings) {
    const overlapX = bounds.max.x > building.x - building.w / 2 - 0.8 && bounds.min.x < building.x + building.w / 2 + 0.8
    const overlapZ = bounds.max.z > building.z - building.d / 2 - 0.8 && bounds.min.z < building.z + building.d / 2 + 0.8
    if (overlapX && overlapZ) return building.name
  }
  return null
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
  const building = spec.at ? findBuilding(spec.at) : null
  if (!url || (spec.at && !building) || (!spec.at && (spec.x === undefined || spec.z === undefined))) {
    throw new Error(`Missing ${spec.id} or ${spec.at ?? 'a world spot'}`)
  }
  const gltf = await loader.loadAsync(url)
  const model = gltf.scene
  if (spec.hide) {
    const hidden = []
    model.traverse((child) => {
      if (spec.hide.test(child.name)) hidden.push(child)
    })
    for (const child of hidden) child.removeFromParent()
  }
  if (spec.trimGround) trimBottomCards(model)
  if (spec.glow) warmNeon(model)
  const grounds = []
  model.traverse((child) => {
    if (child.isMesh && /ground/i.test(child.name)) grounds.push(child)
  })
  for (const child of grounds) child.removeFromParent()
  model.traverse((child) => {
    if (!child.isMesh) return
    const list = Array.isArray(child.material) ? child.material : [child.material]
    for (const material of list) {
      if (!material) continue
      if (spec.dome) {
        material.side = DoubleSide
        material.fog = false
      }
    }
    if (!spec.dome) {
      child.castShadow = true
      child.receiveShadow = true
    }
  })

  const holder = new Group()
  holder.name = `decor-${spec.id}`
  const inner = new Group()
  inner.add(model)
  fitToSize(inner, spec.size, spec.fit, spec.seat)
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

  if (building) {
    const point = facePoint(building, spec.out, spec.lateral)
    holder.position.set(point.x, lift, point.z)
    holder.rotation.y = point.rot
  } else {
    holder.position.set(spec.x, lift, spec.z)
    holder.rotation.y = spec.rot ?? 0
  }
  root.add(holder)
  holder.updateWorldMatrix(true, true)
  const placed = new Box3().setFromObject(holder)
  holder.userData.span = {
    minX: placed.min.x,
    maxX: placed.max.x,
    minY: placed.min.y,
    maxY: placed.max.y,
    minZ: placed.min.z,
    maxZ: placed.max.z,
  }
  const blocked = blocksTown(placed)
  if (blocked) console.warn(`Decor ${spec.id} overlaps ${blocked}`)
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
