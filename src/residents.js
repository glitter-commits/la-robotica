import { Box3, CapsuleGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createGestureProp } from './gestures.js'
import { makeLabel } from './labels.js'
import { buildings, plazaSpot } from './places.js'
import lanternLane from './data/lantern-lane.json' with { type: 'json' }

// caishen-ye.glb stays on disk. He is no longer a resident, so the town does not load that file.
const modelUrls = import.meta.glob(['../models/residents/*.glb', '!../models/residents/caishen-ye.glb'], {
  import: 'default',
  query: '?url',
  eager: true,
})

// A .vrm only loads when that resident has no .glb, so nyx.vrm (22 MB) stays on disk but is not
// shipped while nyx.glb exists. Remove it from this list if nyx.glb ever goes.
const vrmUrls = import.meta.glob(['../models/residents/*.vrm', '!../models/residents/nyx.vrm'], {
  import: 'default',
  query: '?url',
  eager: true,
})

const loader = new GLTFLoader()
// The build slims resident GLBs with meshopt + WebP (scripts/vite-slim-models.mjs).
loader.setMeshoptDecoder(MeshoptDecoder)

// three-vrm is only fetched if a resident really needs a VRM body.
let vrmTools = null
async function vrmLoader() {
  if (!vrmTools) {
    vrmTools = import('@pixiv/three-vrm').then(({ VRMLoaderPlugin, VRMUtils }) => {
      const vrmGltfLoader = new GLTFLoader()
      vrmGltfLoader.register((parser) => new VRMLoaderPlugin(parser))
      return { loader: vrmGltfLoader, VRMUtils }
    })
  }
  return vrmTools
}

// Bodies live in models/residents/ and ship as Vite asset URLs beside the bundle.
// public/models/residents/ is not served. A wrong path on Pages returns the HTML
// shell with status 200, which must fail fast instead of stalling the town.
const MODEL_TIMEOUT_MS = 12000

function resolveAssetUrl(url) {
  if (/^(https?:|\/|data:|blob:)/.test(url)) return url
  return new URL(url, import.meta.url).href
}

async function readModelBuffer(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS)
  try {
    const response = await fetch(resolveAssetUrl(url), { signal: controller.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const type = (response.headers.get('content-type') || '').toLowerCase()
    if (type.includes('text/html')) throw new Error('model URL returned a page, not a GLB')
    const buffer = await response.arrayBuffer()
    if (buffer.byteLength < 12) throw new Error('model file was empty')
    const magic = String.fromCharCode(...new Uint8Array(buffer, 0, 4))
    if (magic !== 'glTF') throw new Error('model file was not a GLB')
    return buffer
  } finally {
    clearTimeout(timer)
  }
}

function parseModel(buffer, url, using = loader) {
  const base = resolveAssetUrl(url)
  const resourcePath = base.slice(0, base.lastIndexOf('/') + 1)
  return new Promise((resolve, reject) => {
    using.parse(buffer, resourcePath, resolve, reject)
  })
}

const buildingById = Object.fromEntries(buildings.map((building) => [building.id, building]))
const bounds = new Box3()
const capsule = new CapsuleGeometry(0.26, 1.16, 4, 8)

export const PLAYER_ID = 'nova-kandy'
export const TALK_RADIUS = 2.35

// Gemma and Alannah don't have a headshot in the repo yet. An empty string
// means "draw a monogram" so the page never requests a missing portrait.
const portraits = new Set([
  'adore-delano',
  'bon-scott',
  'caishen-ye',
  'deadmau5',
  'dirk',
  'dr-house',
  'elle-woods',
  'glados',
  'gwenyth',
  'joe-goldberg',
  'kojima',
  'lil-wayne',
  'moira-rose',
  'nova-kandy',
  'nyx',
  'ruby-da-cherry',
  'rue-bennett',
  'walter-mercado',
  'wheatley',
])

export function portraitSrc(id) {
  const file = id === 'zendaya' ? 'rue-bennett' : id
  if (!portraits.has(file)) return ''
  return `/headshots/${file}.png`
}

function spot(buildingId, lateral = 0, gap = 0.95) {
  const building = buildingById[buildingId]
  const [x, z] = plazaSpot(building, lateral, gap)
  const nearer = plazaSpot(building, lateral, gap + 1.7)
  const side = plazaSpot(building, lateral + 1.15, gap + 0.65)
  return {
    workplace: building.name,
    position: [x, 0, z],
    facing: Math.atan2(building.x - x, building.z - z),
    wander: [nearer, side],
  }
}

const roster = [
  ['dirk', 'Dirk', 'Builds in the workshop', 0xecc472, 'hammer', 'workshop', 0],
  ['kojima', 'Kojima', 'Edits in the media wing', 0xc8b48a, 'screen', 'editing', 0],
  ['glados', 'GLaDOS', 'Archives the town hall', 0xf3effa, 'file', 'town-hall', 1.7],
  ['wheatley', 'Wheatley', 'Runs the internet cafe', 0x9fd4ea, 'mug', 'cafe', 0],
  ['walter-mercado', 'Walter Mercado', 'Watches from the observatory', 0x8a6ad4, 'telescope', 'observatory', 0],
  ['moira-rose', 'Moira Rose', 'Keeps the records room', 0x6b4030, 'folder', 'records', 0],
  ['elle-woods', 'Elle Woods', 'Greets people at the town hall', 0xf2c4d0, 'folder', 'town-hall', -1.7],
  ['dr-house', 'Dr House', 'Sees people at the clinic', 0x6a8eaa, 'cane', 'clinic', 0],
  ['adore-delano', 'Adore Delano', 'Tends the greenhouse', 0xe7a15a, 'sprig', 'greenhouse', 0],
  ['lil-wayne', 'Lil Wayne', 'Performs between the stage and the den', 0xc4a06a, 'mic', 'cafe', 0],
  ['deadmau5', 'deadmau5', 'Makes music in the studio', 0xb7bcc4, 'speaker', 'studio', 0],
  ['zendaya', 'Rue Bennett', 'Creative director', 0xc890e0, 'slate', 'creative', 0],
  ['joe-goldberg', 'Joe Goldberg', 'Looks after the library', 0x7d9a72, 'book', 'library', 0],
  ['ruby-da-cherry', 'Ruby da Cherry', 'Hosts the sesh and rap den', 0xc45c6a, 'note', 'sesh', 0],
  ['bon-scott', 'Bon Scott', 'Keeps the music records', 0xa14a3a, 'disc', 'record-shop', 0],
  ['nyx', 'Nyx', 'Codes in the witchy den', 0x7a5ac4, 'crystal', 'den', 0],
  ['gwenyth', 'Gwenyth', 'Trades languages and riddles', 0x8fbf86, 'ring', 'nook', 0],
  // Gemma (OS: Gemini). models/residents/gemma.glb is not in the repo yet, so she shows as a capsule until it lands.
  ['gemma', 'Gemma', 'TownLink Morning Editor', 0x9b5de5, 'screen', 'townlink-desk', 0],
  // Alannah keeps the clock bench and tower (clock bench building per Ruby's map).
  // models/residents/alannah.glb is not in the repo yet, so she shows as a capsule until it lands.
  ['alannah', 'Alannah', 'Keeps the clock bench and tower', 0xd4a373, 'file', 'clock-bench', 0],
]

// Home number on Lantern Loop (1 to 20, clockwise), from src/data/lantern-lane.json.
const houseById = Object.fromEntries(lanternLane.homes.map((home) => [home.id, home.house]))
export const PLAYER_HOUSE = houseById[PLAYER_ID]

export const residents = roster.map(([id, name, job, color, gesture, buildingId, lateral]) => {
  const place = spot(buildingId, lateral)
  if (id === 'lil-wayne') {
    const cafe = buildingById.cafe
    const [x, z] = plazaSpot(cafe, 0, 2.15)
    place.position = [x, 0, z]
    place.facing = Math.atan2(-x, -z)
    place.wander = [plazaSpot(cafe, 1.4, 3.1), plazaSpot(buildingById.sesh, 0.5, 1.5)]
    place.workplace = 'Open mic'
  }
  return { id, name, job, color, gesture, buildingId, house: houseById[id] ?? null, ...place }
})

export function modelUrlFor(id) {
  const entry = Object.entries(modelUrls).find(([path]) => path.endsWith(`/${id}.glb`))
  return entry ? entry[1] : null
}

function vrmUrlFor(id) {
  const entry = Object.entries(vrmUrls).find(([path]) => path.endsWith(`/${id}.vrm`))
  return entry ? entry[1] : null
}

function prepareModel(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return
    obj.frustumCulled = false
  })
}

function settleFeet(root, hover = false) {
  if (hover) return
  root.updateWorldMatrix(true, true)
  bounds.setFromObject(root)
  const height = bounds.max.y - bounds.min.y
  if (height > 0.2 && (height < 1.35 || height > 2.05)) {
    root.scale.multiplyScalar(1.7 / height)
    root.updateWorldMatrix(true, true)
    bounds.setFromObject(root)
  }
  if (bounds.min.y > 0.04 || bounds.min.y < -0.04) {
    root.position.y -= bounds.min.y
  }
}

async function loadGlb(url, hover = false) {
  const gltf = await parseModel(await readModelBuffer(url), url)
  prepareModel(gltf.scene)
  settleFeet(gltf.scene, hover)
  return { scene: gltf.scene, animations: gltf.animations, vrm: null, hover }
}

async function loadVrm(url) {
  const { loader: vrmGltfLoader, VRMUtils } = await vrmLoader()
  const gltf = await parseModel(await readModelBuffer(url), url, vrmGltfLoader)
  const vrm = gltf.userData.vrm
  if (!vrm) return null
  VRMUtils.rotateVRM0(vrm)
  prepareModel(vrm.scene)
  settleFeet(vrm.scene)
  return { scene: vrm.scene, animations: gltf.animations ?? [], vrm }
}

export async function loadResidentModel(id) {
  const glbUrl = modelUrlFor(id)
  if (glbUrl) {
    try {
      return await loadGlb(glbUrl, id === 'wheatley')
    } catch (error) {
      console.warn(`Could not load resident ${id}`, error)
    }
  }
  const vrmUrl = vrmUrlFor(id)
  if (!vrmUrl || modelUrlFor(id)) return null
  try {
    return await loadVrm(vrmUrl)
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

export function createPlaceholder(resident) {
  const group = new Group()
  const body = new Mesh(
    capsule,
    new MeshStandardMaterial({
      color: resident.color,
      emissive: resident.color,
      emissiveIntensity: 0.16,
      roughness: 0.62,
    }),
  )
  body.position.y = 0.9
  group.add(body)
  const prop = createGestureProp(resident.gesture)
  if (prop) group.add(prop)
  const label = makeLabel(resident.name, 1.45)
  label.position.y = 2.15
  group.add(label)
  return { group, prop }
}
