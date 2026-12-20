import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createGums, painted } from './gum-trees.js'
import { getHomes, onHomesChange } from './homes.js'
import { BRIDGE, CREEK, HOUSE_COUNT, LANE, LOOP, housePlot, houseAngle, onEllipse } from './lane-layout.js'
import { residents } from './residents.js'

// Gum-Tree Lantern Lane and Lantern Loop: the Australian cul-de-sac where everyone lives.
// Everything static is merged into a few vertex-coloured meshes, so the whole street costs a
// handful of draw calls. Homes are dressed per resident (not per house number), so when someone
// moves house in the Homes panel their look moves with them.

const WALL = [0xeadfc8, 0xb9c4a6, 0xc9b8dc, 0xb0694a, 0xb8cad6, 0xd9c29a, 0xb6d8c6, 0xe8d4b8, 0x9fb0c8, 0xd8c8e8]
const ROOF = [0x3b3d42, 0x5e6360, 0x6e2c26, 0xe4e2da, 0x364152, 0xa4553a, 0x4a5a4e]
const TRIM = [0xf4f0e8, 0xf2e6cc, 0x3a3440, 0xe8e0f0]
const BIN_LIDS = [0xc8382e, 0xe2b93b, 0x3c8a4a]

function hashOf(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function seeded(seed) {
  let s = seed || 1
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function asphaltTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#5b5860'
  ctx.fillRect(0, 0, size, size)
  const rand = seeded(77)
  for (let i = 0; i < 5200; i += 1) {
    const shade = 70 + Math.floor(rand() * 70)
    ctx.fillStyle = `rgba(${shade},${shade - 4},${shade + 6},${0.25 + rand() * 0.4})`
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2)
  }
  // A few tar-sealed cracks and patches so it reads as an old suburban street.
  ctx.strokeStyle = 'rgba(30,28,34,0.45)'
  ctx.lineWidth = 1.2
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath()
    let x = rand() * size
    let y = rand() * size
    ctx.moveTo(x, y)
    for (let k = 0; k < 6; k += 1) {
      x += (rand() - 0.5) * 40
      y += (rand() - 0.3) * 30
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(40,38,46,0.35)'
  ctx.fillRect(rand() * size, rand() * size, 50, 30)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Soft round glow for light pools under lanterns (bright middle, fades to nothing).
let poolTexture = null
export function softPoolTexture() {
  if (poolTexture) return poolTexture
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  poolTexture = new CanvasTexture(canvas)
  return poolTexture
}

function rippleTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#9cc3d6'
  ctx.fillRect(0, 0, size, size)
  const rand = seeded(9)
  for (let i = 0; i < 60; i += 1) {
    ctx.strokeStyle = `rgba(255,255,255,${0.15 + rand() * 0.25})`
    ctx.lineWidth = 1
    ctx.beginPath()
    const x = rand() * size
    const y = rand() * size
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 6, y - 2, x + 12 + rand() * 10, y)
    ctx.stroke()
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  return texture
}

// Collects coloured parts and merges them into one geometry.
class Kit {
  constructor() {
    this.parts = []
    this.frame = new Matrix4()
    this.m = new Matrix4()
    this.q = new Quaternion()
    this.e = new Euler()
    this.v = new Vector3()
    this.s = new Vector3()
  }

  place(geometry, hex, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const geo = painted(geometry, hex)
    this.q.setFromEuler(this.e.set(rx, ry, rz))
    this.m.compose(this.v.set(x, y, z), this.q, this.s.set(sx, sy, sz))
    geo.applyMatrix4(this.m)
    geo.applyMatrix4(this.frame)
    this.parts.push(geo)
    return this
  }

  box(hex, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) {
    return this.place(new BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz)
  }

  cyl(hex, rTop, rBottom, h, x, y, z, segments = 6, rx = 0, rz = 0) {
    return this.place(new CylinderGeometry(rTop, rBottom, h, segments), hex, x, y, z, rx, 0, rz)
  }

  build() {
    if (!this.parts.length) return new BufferGeometry()
    const merged = mergeGeometries(this.parts)
    for (const part of this.parts) part.dispose()
    this.parts = []
    return merged
  }
}

// A strip that follows the Loop ellipse, from `inner` to `outer` metres off the road centreline.
function ellipseStrip(inner, outer, y, segments = 128, uvScale = 0.25) {
  const positions = []
  const uvs = []
  const indices = []
  let run = 0
  let prev = null
  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2
    const a = onEllipse(angle, inner)
    const b = onEllipse(angle, outer)
    if (prev) run += Math.hypot(b.x - prev.x, b.z - prev.z)
    prev = b
    positions.push(a.x, y, a.z, b.x, y, b.z)
    uvs.push(run * uvScale, 0, run * uvScale, (outer - inner) * uvScale)
    if (i < segments) {
      const k = i * 2
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function ellipseFill(extra, y, segments = 96) {
  const positions = [LOOP.x, y, LOOP.z]
  const uvs = [0, 0]
  const indices = []
  for (let i = 0; i <= segments; i += 1) {
    const p = onEllipse((i / segments) * Math.PI * 2, extra)
    positions.push(p.x, y, p.z)
    uvs.push((p.x - LOOP.x) * 0.25, (p.z - LOOP.z) * 0.25)
    if (i < segments) indices.push(0, i + 2, i + 1)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// World-scaled quad for one lane segment (UVs in metres / 4 so the asphalt tiles evenly).
function laneQuad(ax, az, bx, bz, half, y) {
  const dx = bx - ax
  const dz = bz - az
  const len = Math.hypot(dx, dz)
  const px = (-dz / len) * half
  const pz = (dx / len) * half
  const positions = [ax + px, y, az + pz, ax - px, y, az - pz, bx + px, y, bz + pz, bx - px, y, bz - pz]
  const s = 0.25
  const uvs = [0, 0, half * 2 * s, 0, 0, len * s, half * 2 * s, len * s]
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setIndex([0, 2, 1, 1, 2, 3])
  geo.computeVertexNormals()
  return geo
}

function residentColor(id) {
  const found = residents.find((resident) => resident.id === id)
  if (found) return found.color
  return id === 'nova-kandy' ? 0xc890e0 : 0xecc472
}

// How a home looks, from its resident: hashed choices plus the optional style/tint/mirror in lantern-lane.json.
export function homeLook(home) {
  const rand = seeded(hashOf(home.id))
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const look = {
    wall: pick(WALL),
    roof: pick(ROOF),
    trim: pick(TRIM),
    roofType: pick(['hip', 'hip', 'gable', 'skillion']),
    veranda: rand() < 0.55,
    fence: pick(['picket', 'brick', 'hedge', 'none']),
    solar: rand() < 0.5,
    chimney: rand() < 0.35,
    aircon: rand() < 0.5,
    hoist: rand() < 0.45,
    pots: 1 + Math.floor(rand() * 3),
    lid: pick(BIN_LIDS),
    storeys: 1,
    beams: false,
    door: residentColor(home.id),
    mirror: Boolean(home.mirror),
  }
  if (home.style === 'villa') Object.assign(look, { storeys: 2, roofType: 'hip', veranda: true })
  if (home.style === 'cottage') Object.assign(look, { roofType: 'gable', veranda: true, fence: 'picket' })
  if (home.style === 'gable') Object.assign(look, { roofType: 'gable', chimney: true })
  if (home.style === 'medieval') Object.assign(look, { roofType: 'gable', beams: true, wall: 0xeadfc8, roof: 0x5a3a2a })
  if (home.tint) look.wall = new Color(look.wall).multiply(new Color(home.tint)).getHex()
  return look
}

const W = 3.4
const D = 2.8

function dressHome(kit, glass, home, lanterns) {
  const look = homeLook(home)
  const flip = look.mirror ? -1 : 1
  const h = look.storeys === 2 ? 3.9 : 2.35
  // Brick plinth, walls, fascia.
  kit.box(0x7a4a3a, W + 0.16, 0.3, D + 0.16, 0, 0.15, 0)
  kit.box(look.wall, W, h, D, 0, 0.3 + h / 2, 0)
  if (look.storeys === 2) kit.box(look.trim, W + 0.06, 0.12, D + 0.06, 0, 0.3 + h / 2, 0)
  kit.box(look.trim, W + 0.12, 0.14, D + 0.12, 0, 0.3 + h, 0)
  if (look.beams) {
    for (const x of [-1.3, -0.45, 0.45, 1.3]) kit.box(0x4a3226, 0.1, h, 0.04, x, 0.3 + h / 2, D / 2 + 0.01)
    kit.box(0x4a3226, W, 0.1, 0.04, 0, 0.3 + h * 0.55, D / 2 + 0.01)
  }
  // Roof.
  const top = 0.3 + h + 0.07
  if (look.roofType === 'hip') {
    kit.place(new ConeGeometry(1, 1, 4, 1), look.roof, 0, top + 0.55, 0, 0, Math.PI / 4, 0, (W + 0.6) / Math.SQRT2, 1.1, (D + 0.6) / Math.SQRT2)
  } else if (look.roofType === 'gable') {
    const prism = new CylinderGeometry(1, 1, 1, 3)
    prism.applyMatrix4(new Matrix4().makeRotationX(-Math.PI / 2))
    prism.applyMatrix4(new Matrix4().makeTranslation(0, 0.5, 0))
    prism.applyMatrix4(new Matrix4().makeRotationY(Math.PI / 2))
    const rise = home.style === 'gable' || look.beams ? 1.5 : 1.05
    kit.place(prism, look.roof, 0, top, 0, 0, 0, 0, W + 0.5, rise / 1.5, (D + 0.6) / 1.732)
  } else {
    kit.box(look.roof, W + 0.5, 0.14, D + 0.6, 0, top + 0.35, 0, 0, 0.24)
  }
  if (look.chimney) kit.box(0x8a5a48, 0.4, 1.3, 0.4, -1.0 * flip, top + 0.6, -0.5)
  if (look.solar && look.roofType !== 'gable') {
    kit.box(0x22304a, 1.5, 0.05, 0.9, 0.55 * flip, top + 0.42, -0.45, 0, -0.32)
  } else if (look.solar) {
    kit.box(0x22304a, 1.5, 0.05, 0.8, 0.5 * flip, top + 0.5, -0.5, 0, -0.55)
  }
  // Front door in the resident's own colour, with a step.
  const doorX = 0.75 * flip
  kit.box(look.trim, 0.86, 1.62, 0.06, doorX, 0.3 + 0.8, D / 2 + 0.02)
  kit.box(look.door, 0.72, 1.5, 0.07, doorX, 0.3 + 0.76, D / 2 + 0.03)
  kit.box(0xc9c2b4, 1.0, 0.12, 0.45, doorX, 0.06, D / 2 + 0.28)
  // Windows: frames in the house trim, glass glows after dark.
  const windows = [
    [-0.75 * flip, 1.35, D / 2, 0],
    [-1.72, 1.35, 0, Math.PI / 2],
    [1.72, 1.35, 0, -Math.PI / 2],
    [0, 1.35, -D / 2, Math.PI],
  ]
  if (look.storeys === 2) windows.push([-0.75 * flip, 3.0, D / 2, 0], [0.75 * flip, 3.0, D / 2, 0])
  for (const [x, y, z, ry] of windows) {
    const out = 0.03
    const nx = Math.sin(ry) * out
    const nz = Math.cos(ry) * out
    kit.box(look.trim, 1.0, 0.86, 0.05, x + nx * 0.5, y, z + nz * 0.5, ry)
    glass.box(0xffffff, 0.84, 0.7, 0.02, x + nx, y, z + nz, ry)
    kit.box(look.trim, 1.06, 0.06, 0.16, x + nx * 2, y - 0.45, z + nz * 2, ry)
  }
  // Veranda: deck, posts and a little roof (Queenslander style).
  if (look.veranda) {
    kit.box(0x8a6a52, W, 0.12, 0.85, 0, 0.36, D / 2 + 0.42)
    for (const x of [-1.6, -0.2 * flip, 1.6]) kit.box(look.trim, 0.08, 1.8, 0.08, x, 1.3, D / 2 + 0.8)
    kit.box(look.trim, W, 0.05, 0.04, 0, 0.85, D / 2 + 0.82)
    kit.box(look.roof, W + 0.2, 0.08, 1.0, 0, 2.25, D / 2 + 0.45, 0, 0.12)
  } else {
    kit.box(look.roof, 1.3, 0.06, 0.6, doorX, 2.05, D / 2 + 0.3, 0, 0.18)
  }
  if (look.aircon) kit.box(0xdcd8d0, 0.7, 0.5, 0.32, 1.95 * flip, 0.55, -0.4)
  // Front yard: letterbox, bins, pot plants, fence.
  const yard = D / 2 + 1.25
  kit.box(0x6b5344, 0.08, 0.9, 0.08, -1.45 * flip, 0.45, yard)
  kit.box(look.door, 0.34, 0.26, 0.24, -1.45 * flip, 0.98, yard)
  kit.box(0x2f5a3a, 0.42, 0.75, 0.42, 2.05 * flip, 0.38, D / 2 + 0.55)
  kit.box(look.lid, 0.46, 0.06, 0.46, 2.05 * flip, 0.78, D / 2 + 0.55)
  kit.box(0x2f5a3a, 0.42, 0.75, 0.42, 2.05 * flip, 0.38, D / 2 + 1.05)
  kit.box(BIN_LIDS[(BIN_LIDS.indexOf(look.lid) + 1) % 3], 0.46, 0.06, 0.46, 2.05 * flip, 0.78, D / 2 + 1.05)
  for (let i = 0; i < look.pots; i += 1) {
    const px = (doorX + (i % 2 ? 0.62 : -0.62)) * 1
    kit.cyl(0xb0623e, 0.14, 0.1, 0.26, px, 0.13, D / 2 + 0.55 + i * 0.05)
    kit.place(new SphereGeometry(0.2, 6, 5), 0x5e8a5a, px, 0.38, D / 2 + 0.55 + i * 0.05)
  }
  if (look.fence === 'picket') {
    for (let x = -1.65; x <= -0.2; x += 0.22) kit.box(0xf4f0e8, 0.07, 0.55, 0.05, x * flip, 0.28, yard + 0.1)
    kit.box(0xf4f0e8, 1.5, 0.05, 0.04, -0.93 * flip, 0.42, yard + 0.1)
  } else if (look.fence === 'brick') {
    kit.box(0xa0583e, 1.4, 0.45, 0.22, -0.95 * flip, 0.23, yard + 0.1)
    kit.box(0xc9c2b4, 1.45, 0.06, 0.26, -0.95 * flip, 0.48, yard + 0.1)
  } else if (look.fence === 'hedge') {
    kit.box(0x4f7a52, 1.4, 0.6, 0.4, -0.95 * flip, 0.3, yard + 0.05)
  }
  // Back yard: the Hills Hoist.
  if (look.hoist) {
    kit.cyl(0xbab6ae, 0.04, 0.05, 2.0, 0, 1.0, -D / 2 - 1.4)
    for (const ry of [0, Math.PI / 2]) kit.box(0xbab6ae, 2.2, 0.04, 0.04, 0, 1.95, -D / 2 - 1.4, ry + 0.3)
    const washing = [0xf3effa, 0x7a9ac4, 0xe7a15a, 0x9b5de5]
    washing.forEach((hex, i) => {
      const a = 0.3 + (i * Math.PI) / 2
      kit.box(hex, 0.45, 0.4, 0.02, Math.cos(a) * 0.8, 1.7, -D / 2 - 1.4 - Math.sin(a) * 0.8, -a)
    })
  }
  // Porch lantern by the door, tinted toward the resident's colour.
  lanterns.push({ local: [doorX - 0.62 * flip, 1.95, D / 2 + 0.12], color: new Color(0xffc98a).lerp(new Color(look.door), 0.35), size: 0.7, paper: true })
}

export function buildLanternLane(ctx) {
  const { root, flats, glows, obstacles } = ctx
  const group = new Group()
  group.name = 'lantern-lane'
  root.add(group)

  const kitMaterial = new MeshLambertMaterial({ vertexColors: true, color: 0xffffff })
  flats.push({ material: kitMaterial, day: new Color(0xffffff), night: new Color(0x8a7fb0) })
  const windowGlow = new MeshLambertMaterial({ color: 0x3a3048, emissive: 0xffc27a, emissiveIntensity: 0.1 })
  glows.push(windowGlow)

  // Roads: asphalt with kerbs, concrete footpaths and the Loop's green.
  const asphalt = asphaltTexture()
  const roadMat = new MeshLambertMaterial({ map: asphalt, color: 0xffffff })
  flats.push({ material: roadMat, day: new Color(0xffffff), night: new Color(0x6a5f86) })
  const pathMat = new MeshLambertMaterial({ color: 0xcfc6b6 })
  flats.push({ material: pathMat, day: new Color(0xcfc6b6), night: new Color(0x4a4258) })
  const lawnMat = new MeshLambertMaterial({ color: 0x8a9a5e })
  flats.push({ material: lawnMat, day: new Color(0x8a9a5e), night: new Color(0x26303a) })
  const half = LOOP.road / 2

  const road = new Mesh(ellipseStrip(-half, half, 0.035), roadMat)
  const footOuter = new Mesh(ellipseStrip(half + 0.15, half + 1.25, 0.06), pathMat)
  const footInner = new Mesh(ellipseStrip(-half - 0.85, -half - 0.15, 0.06), pathMat)
  const green = new Mesh(ellipseFill(-half - 0.85, 0.045), lawnMat)
  group.add(road, footOuter, footInner, green)

  for (let i = 0; i < LANE.points.length - 1; i += 1) {
    const [ax, az] = LANE.points[i]
    const [bx, bz] = LANE.points[i + 1]
    const bridge = az === bz && ax < CREEK.x0 && bx > CREEK.x1
    if (bridge) {
      group.add(new Mesh(laneQuad(ax, az, CREEK.x0 - 0.9, bz, LANE.width / 2, 0.03), roadMat))
      group.add(new Mesh(laneQuad(CREEK.x1 + 0.6, az, bx, bz, LANE.width / 2, 0.03), roadMat))
    } else {
      group.add(new Mesh(laneQuad(ax, az, bx, bz, LANE.width / 2, 0.03), roadMat))
    }
    if (i > 0) {
      const joint = new Mesh(new CircleGeometry(LANE.width / 2, 20), roadMat)
      joint.rotation.x = -Math.PI / 2
      joint.position.set(ax, 0.031, az)
      group.add(joint)
    }
  }

  const kit = new Kit()
  const lanterns = []
  const gumSpots = []
  const rand = seeded(20261220)

  // Kerbs along both edges of the Loop road.
  const kerbSegments = 120
  for (const extra of [-half - 0.08, half + 0.08]) {
    for (let i = 0; i < kerbSegments; i += 1) {
      const a0 = (i / kerbSegments) * Math.PI * 2
      const a1 = ((i + 1) / kerbSegments) * Math.PI * 2
      const p0 = onEllipse(a0, extra)
      const p1 = onEllipse(a1, extra)
      const mid = { x: (p0.x + p1.x) / 2, z: (p0.z + p1.z) / 2 }
      // Leave the kerb open where the lane joins the Loop.
      if (extra < 0 ? false : Math.abs(mid.z - LOOP.z) < LANE.width / 2 + 0.1 && mid.x < LOOP.x) continue
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z)
      kit.box(0xd8d2c6, 0.2, 0.14, len + 0.02, mid.x, 0.07, mid.z, Math.atan2(p1.x - p0.x, p1.z - p0.z))
    }
  }
  // Kerbs along the lane (gaps at the bridge and the joints).
  for (let i = 0; i < LANE.points.length - 1; i += 1) {
    const [ax, az] = LANE.points[i]
    const [bx, bz] = LANE.points[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    const dirX = (bx - ax) / len
    const dirZ = (bz - az) / len
    const ry = Math.atan2(dirX, dirZ)
    for (let s = 1.6; s < len - 1.6; s += 2) {
      const cx = ax + dirX * (s + 1)
      const cz = az + dirZ * (s + 1)
      if (cx > CREEK.x0 - 1 && cx < CREEK.x1 + 0.8 && Math.abs(cz - (BRIDGE.z0 + BRIDGE.z1) / 2) < 3) continue
      for (const side of [-1, 1]) {
        const ox = -dirZ * side * (LANE.width / 2 + 0.08)
        const oz = dirX * side * (LANE.width / 2 + 0.08)
        kit.box(0xd8d2c6, 0.2, 0.14, 2.02, cx + ox, 0.07, cz + oz, ry)
      }
    }
  }

  // Lanterns along the lane: paper ones in the village, glass ones past the creek.
  for (let i = 0; i < LANE.points.length - 1; i += 1) {
    const [ax, az] = LANE.points[i]
    const [bx, bz] = LANE.points[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    const dirX = (bx - ax) / len
    const dirZ = (bz - az) / len
    let side = 1
    for (let s = 3; s < len - 2; s += 7.5) {
      const x = ax + dirX * s - dirZ * side * 2.05
      const z = az + dirZ * s + dirX * side * 2.05
      side = -side
      if (x > CREEK.x0 - 1.5 && x < CREEK.x1 + 1.5) continue
      if (ctx.blocked(x, z, 0.5)) continue
      lanterns.push({ post: true, at: [x, z], paper: x < CREEK.x0 })
    }
  }
  // Around the Loop, on the outer footpath between every second pair of homes.
  for (let n = 1; n < HOUSE_COUNT; n += 2) {
    const angle = (houseAngle(n) + houseAngle(n + 1)) / 2
    const p = onEllipse(angle, half + 0.95)
    lanterns.push({ post: true, at: [p.x, p.z], paper: false })
  }
  for (let k = 0; k < 4; k += 1) {
    const p = onEllipse((k / 4) * Math.PI * 2 + Math.PI / 4, -half - 0.5)
    lanterns.push({ post: true, at: [p.x, p.z], paper: true })
  }

  // The creek, its banks and the footbridge.
  const ripple = rippleTexture()
  ripple.repeat.set(1, 40)
  const waterMat = new MeshLambertMaterial({ color: 0x5d8fae, map: ripple, emissive: 0x0a1a28, polygonOffset: true, polygonOffsetFactor: -2 })
  flats.push({ material: waterMat, day: new Color(0x5d8fae), night: new Color(0x2a3a64) })
  const creekLength = CREEK.z1 - CREEK.z0
  const water = new Mesh(new PlaneGeometry(CREEK.x1 - CREEK.x0, creekLength), waterMat)
  water.rotation.x = -Math.PI / 2
  water.position.set((CREEK.x0 + CREEK.x1) / 2, 0.012, (CREEK.z0 + CREEK.z1) / 2)
  water.receiveShadow = true
  group.add(water)
  for (const [x0, x1] of [
    [CREEK.x0 - 0.6, CREEK.x0],
    [CREEK.x1, CREEK.x1 + 0.6],
  ]) {
    kit.box(0x8a7a5e, x1 - x0, 0.05, creekLength, (x0 + x1) / 2, 0.025, (CREEK.z0 + CREEK.z1) / 2)
  }
  for (let i = 0; i < 90; i += 1) {
    const side = rand() < 0.5 ? CREEK.x0 - 0.25 : CREEK.x1 + 0.25
    const z = CREEK.z0 + rand() * creekLength
    if (z > BRIDGE.z0 - 1 && z < BRIDGE.z1 + 1) continue
    const r = 0.16 + rand() * 0.22
    kit.place(new SphereGeometry(r, 6, 4), rand() < 0.5 ? 0x8f8678 : 0x6f685e, side + (rand() - 0.5) * 0.4, r * 0.3, z, 0, rand() * 3, 0, 1, 0.55, 1)
  }
  const bridgeX0 = CREEK.x0 - 1.0
  const bridgeX1 = CREEK.x1 + 0.7
  const bridgeZ = (BRIDGE.z0 + BRIDGE.z1) / 2
  for (let x = bridgeX0 + 0.12; x < bridgeX1; x += 0.3) kit.box(x % 0.6 < 0.3 ? 0x7a5236 : 0x6b4a30, 0.26, 0.1, 3.1, x, 0.14, bridgeZ)
  for (const z of [BRIDGE.z0 + 0.12, BRIDGE.z1 - 0.12]) {
    kit.box(0x5a3e2a, bridgeX1 - bridgeX0, 0.08, 0.1, (bridgeX0 + bridgeX1) / 2, 0.95, z)
    kit.box(0x5a3e2a, bridgeX1 - bridgeX0, 0.06, 0.08, (bridgeX0 + bridgeX1) / 2, 0.55, z)
    for (let x = bridgeX0; x <= bridgeX1 + 0.01; x += (bridgeX1 - bridgeX0) / 4) kit.box(0x5a3e2a, 0.12, 1.0, 0.12, x, 0.5, z)
    obstacles.push({ minX: bridgeX0, maxX: bridgeX1, minZ: z - 0.08, maxZ: z + 0.08, h: 1.0 })
  }
  for (const x of [bridgeX0, bridgeX1]) {
    for (const z of [BRIDGE.z0 - 0.15, BRIDGE.z1 + 0.15]) lanterns.push({ post: true, at: [x, z], paper: true, short: true })
  }
  // The creek blocks the way except over the bridge.
  obstacles.push({ minX: CREEK.x0, maxX: CREEK.x1, minZ: CREEK.z0, maxZ: BRIDGE.z0 - 0.05, h: 0.2 })
  obstacles.push({ minX: CREEK.x0, maxX: CREEK.x1, minZ: BRIDGE.z1 + 0.05, maxZ: CREEK.z1, h: 0.2 })

  // The green in the middle of the Loop: duck pond, Caishen Ye's statue, a council BBQ and a picnic table.
  const pond = { x: LOOP.x - 1.6, z: LOOP.z - 4, rx: 2.8, rz: 2.0 }
  const pondMat = new MeshLambertMaterial({ color: 0x5d8fae, map: rippleTexture(), polygonOffset: true, polygonOffsetFactor: -3 })
  flats.push({ material: pondMat, day: new Color(0x5d8fae), night: new Color(0x2a3a64) })
  const pondMesh = new Mesh(new CircleGeometry(1, 32), pondMat)
  pondMesh.rotation.x = -Math.PI / 2
  pondMesh.scale.set(pond.rx, pond.rz, 1)
  pondMesh.position.set(pond.x, 0.055, pond.z)
  group.add(pondMesh)
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2
    kit.place(new SphereGeometry(0.22, 6, 4), 0x9a9080, pond.x + Math.cos(a) * (pond.rx + 0.1), 0.06, pond.z + Math.sin(a) * (pond.rz + 0.1), 0, a, 0, 1, 0.5, 1)
  }
  for (let i = 0; i < 14; i += 1) {
    const a = rand() * Math.PI * 2
    kit.cyl(0x5f7a3e, 0.02, 0.03, 0.7 + rand() * 0.4, pond.x + Math.cos(a) * pond.rx * 0.95, 0.4, pond.z + Math.sin(a) * pond.rz * 0.95, 4, (rand() - 0.5) * 0.3)
  }
  obstacles.push({ minX: pond.x - pond.rx * 0.8, maxX: pond.x + pond.rx * 0.8, minZ: pond.z - pond.rz * 0.8, maxZ: pond.z + pond.rz * 0.8, h: 0.3 })

  // Caishen Ye is a statue only.
  const statue = { x: LOOP.x + 3.2, z: LOOP.z - 1.8 }
  kit.box(0xbdb6aa, 1.2, 0.9, 1.2, statue.x, 0.45, statue.z)
  kit.box(0xd0c9bc, 1.35, 0.12, 1.35, statue.x, 0.96, statue.z)
  kit.place(new ConeGeometry(0.42, 1.1, 8), 0xd4a843, statue.x, 1.57, statue.z)
  kit.place(new SphereGeometry(0.22, 10, 8), 0xdcb24f, statue.x, 2.3, statue.z)
  kit.cyl(0xc49a3a, 0.2, 0.24, 0.16, statue.x, 2.52, statue.z, 10)
  kit.box(0xc49a3a, 0.62, 0.06, 0.1, statue.x, 2.5, statue.z)
  kit.place(new SphereGeometry(0.14, 8, 6), 0xe8c060, statue.x, 1.6, statue.z + 0.36, 0, 0, 0, 1.4, 0.7, 1)
  obstacles.push({ minX: statue.x - 0.7, maxX: statue.x + 0.7, minZ: statue.z - 0.7, maxZ: statue.z + 0.7, h: 2.6 })

  const bbq = { x: LOOP.x - 2.8, z: LOOP.z + 4.6 }
  kit.box(0xa0583e, 1.6, 0.85, 0.8, bbq.x, 0.43, bbq.z)
  kit.box(0x9a9ea4, 1.5, 0.06, 0.7, bbq.x, 0.88, bbq.z)
  kit.box(0x3a3a40, 0.8, 0.02, 0.5, bbq.x, 0.92, bbq.z)
  obstacles.push({ minX: bbq.x - 0.85, maxX: bbq.x + 0.85, minZ: bbq.z - 0.45, maxZ: bbq.z + 0.45, h: 0.9 })
  const table = { x: LOOP.x + 0.6, z: LOOP.z + 5.2 }
  kit.box(0x8a6a4a, 1.8, 0.07, 0.8, table.x, 0.75, table.z)
  for (const dz of [-0.62, 0.62]) kit.box(0x7a5a3e, 1.8, 0.06, 0.3, table.x, 0.45, table.z + dz)
  for (const dx of [-0.7, 0.7]) kit.box(0x6b4a30, 0.08, 0.75, 1.5, table.x + dx, 0.38, table.z, 0, 0, 0)
  obstacles.push({ minX: table.x - 0.95, maxX: table.x + 0.95, minZ: table.z - 0.8, maxZ: table.z + 0.8, h: 0.8 })

  // Gum trees: along the lane, on the green, behind the homes and along the creek.
  for (let i = 0; i < LANE.points.length - 1; i += 1) {
    const [ax, az] = LANE.points[i]
    const [bx, bz] = LANE.points[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    const dirX = (bx - ax) / len
    const dirZ = (bz - az) / len
    for (let s = 6.5; s < len - 2; s += 7.5) {
      for (const side of [-1, 1]) {
        const off = 3.4 + rand() * 1.2
        const x = ax + dirX * (s + rand()) - dirZ * side * off
        const z = az + dirZ * (s + rand()) + dirX * side * off
        if (x > CREEK.x0 - 1.4 && x < CREEK.x1 + 1.4) continue
        if (ctx.blocked(x, z, 1.6)) continue
        gumSpots.push({ x, z, scale: 0.9 + rand() * 0.45, turn: rand() * 6.28, stretch: 0.9 + rand() * 0.3 })
      }
    }
  }
  for (const [dx, dz] of [
    [-4.5, 0.8],
    [4.6, 4.4],
    [1.8, -6.6],
    [-5.2, -7.6],
    [5.4, -6.8],
  ]) {
    gumSpots.push({ x: LOOP.x + dx, z: LOOP.z + dz, scale: 1.1 + rand() * 0.35, turn: rand() * 6.28, stretch: 1 })
  }
  for (let n = 1; n <= HOUSE_COUNT; n += 1) {
    const a0 = houseAngle(n)
    const a1 = n < HOUSE_COUNT ? houseAngle(n + 1) : null
    const back = onEllipse(a0 + 0.06, 10.6 + rand() * 1.5)
    gumSpots.push({ x: back.x, z: back.z, scale: 1.0 + rand() * 0.5, turn: rand() * 6.28, stretch: 1 + rand() * 0.25 })
    if (a1 !== null && n % 3 === 0) {
      const gap = onEllipse((a0 + a1) / 2, 6.8)
      gumSpots.push({ x: gap.x, z: gap.z, scale: 0.75 + rand() * 0.25, turn: rand() * 6.28, stretch: 1 })
    }
  }
  for (let z = CREEK.z0 + 4; z < CREEK.z1 - 4; z += 6 + rand() * 5) {
    if (z > BRIDGE.z0 - 4 && z < BRIDGE.z1 + 4) continue
    const x = rand() < 0.5 ? CREEK.x0 - 1.6 - rand() * 1.5 : CREEK.x1 + 1.6 + rand() * 1.5
    if (ctx.blocked(x, z, 1.4)) continue
    gumSpots.push({ x, z, scale: 0.9 + rand() * 0.5, turn: rand() * 6.28, stretch: 1 + rand() * 0.3 })
  }
  // Scattered gums in the open paddock land around the town.
  for (let i = 0; i < 70; i += 1) {
    const x = -80 + rand() * 160
    const z = -80 + rand() * 160
    const inVillage = Math.abs(x) < 37 && Math.abs(z) < 37
    const inLoop = ((x - LOOP.x) / 19) ** 2 + ((z - LOOP.z) / 23) ** 2 < 1
    const nearCreek = x > CREEK.x0 - 1.5 && x < CREEK.x1 + 1.5
    const nearLane = Math.abs(z + 24) < 4 && x < 46
    if (inVillage || inLoop || nearCreek || nearLane) continue
    gumSpots.push({ x, z, scale: 0.9 + rand() * 0.7, turn: rand() * 6.28, stretch: 0.9 + rand() * 0.4 })
  }
  const gums = createGums(gumSpots, flats)
  group.add(gums.mesh)

  // Lantern posts are part of the static kit; their heads are instanced so each can flicker.
  for (const lantern of lanterns) {
    if (!lantern.post) continue
    const [x, z] = lantern.at
    const h = lantern.short ? 1.35 : 2.55
    lantern.local = null
    lantern.world = [x, h + 0.05, z]
    kit.cyl(0x2b2a30, 0.045, 0.07, h, x, h / 2, z)
    kit.cyl(0x2b2a30, 0.12, 0.14, 0.12, x, 0.06, z)
    kit.place(new ConeGeometry(0.24, 0.18, 4), 0x2b2a30, x, h + 0.33, z, 0, Math.PI / 4)
    lantern.color = new Color(lantern.paper ? 0xffc27a : 0xffe2b0)
    lantern.size = lantern.short ? 0.8 : 1
  }

  const staticMesh = new Mesh(kit.build(), kitMaterial)
  staticMesh.castShadow = true
  staticMesh.receiveShadow = true
  group.add(staticMesh)

  // Homes, rebuilt when someone moves house.
  const plots = []
  for (let n = 1; n <= HOUSE_COUNT; n += 1) {
    const plot = housePlot(n)
    plots.push(plot)
    const c = Math.abs(Math.cos(plot.rot))
    const s = Math.abs(Math.sin(plot.rot))
    const hw = (W * c + D * s) * 0.42
    const hd = (W * s + D * c) * 0.42
    obstacles.push({ minX: plot.x - hw, maxX: plot.x + hw, minZ: plot.z - hd, maxZ: plot.z + hd, h: 3.2 })
  }

  const headGeo = new BoxGeometry(0.26, 0.36, 0.26)
  const headMat = new MeshBasicMaterial({ color: 0xffffff })
  const poolMat = new MeshBasicMaterial({ color: 0xffc27a, map: softPoolTexture(), transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })
  const poolGeo = new PlaneGeometry(3.6, 3.6)
  let homeMeshes = null
  let headMesh = null
  let poolMesh = null
  let allLanterns = []

  function buildHomes() {
    if (homeMeshes) {
      for (const mesh of homeMeshes) {
        group.remove(mesh)
        mesh.geometry.dispose()
      }
    }
    if (headMesh) {
      group.remove(headMesh, poolMesh)
      headMesh.dispose()
      poolMesh.dispose()
    }
    const homeKit = new Kit()
    const glassKit = new Kit()
    const porch = []
    const homes = getHomes()
    for (const home of homes) {
      const plot = plots[home.house - 1]
      if (!plot) continue
      const frame = new Matrix4().makeRotationY(plot.rot).setPosition(plot.x, 0, plot.z)
      homeKit.frame.copy(frame)
      glassKit.frame.copy(frame)
      const before = porch.length
      dressHome(homeKit, glassKit, home, porch)
      for (let i = before; i < porch.length; i += 1) {
        const v = new Vector3(...porch[i].local).applyMatrix4(frame)
        porch[i].world = [v.x, v.y, v.z]
      }
    }
    const solid = new Mesh(homeKit.build(), kitMaterial)
    solid.castShadow = true
    solid.receiveShadow = true
    const glass = new Mesh(glassKit.build(), windowGlow)
    homeMeshes = [solid, glass]
    group.add(solid, glass)

    allLanterns = lanterns.filter((lantern) => lantern.world).concat(porch)
    allLanterns.forEach((lantern, i) => {
      lantern.phase = i * 1.7 + (lantern.world[0] + lantern.world[2]) * 0.13
    })
    headMesh = new InstancedMesh(headGeo, headMat, allLanterns.length)
    headMesh.instanceColor = new InstancedBufferAttribute(new Float32Array(allLanterns.length * 3), 3)
    const pooled = allLanterns.filter((lantern) => lantern.post)
    poolMesh = new InstancedMesh(poolGeo, poolMat, pooled.length)
    const dummy = new Object3D()
    allLanterns.forEach((lantern, i) => {
      dummy.position.set(...lantern.world)
      dummy.rotation.set(0, lantern.phase, 0)
      dummy.scale.setScalar(lantern.size ?? 1)
      dummy.updateMatrix()
      headMesh.setMatrixAt(i, dummy.matrix)
    })
    pooled.forEach((lantern, i) => {
      dummy.position.set(lantern.world[0], 0.07, lantern.world[2])
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.scale.setScalar(lantern.short ? 0.7 : 1)
      dummy.updateMatrix()
      poolMesh.setMatrixAt(i, dummy.matrix)
    })
    for (const mesh of [headMesh, poolMesh]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    group.add(headMesh, poolMesh)
  }
  buildHomes()
  onHomesChange(() => buildHomes())

  // A couple of real lights for the green and the bridge; the rest is glow and light pools.
  const greenLight = new PointLight(0xffc98a, 0, 16, 2)
  greenLight.position.set(LOOP.x, 3.2, LOOP.z)
  const bridgeLight = new PointLight(0xffb870, 0, 10, 2)
  bridgeLight.position.set((CREEK.x0 + CREEK.x1) / 2, 2, bridgeZ)
  group.add(greenLight, bridgeLight)

  // Three ducks paddle about the pond.
  const duckBody = new MeshLambertMaterial({ color: 0xf4efe4 })
  const duckHead = new MeshLambertMaterial({ color: 0x3d6a4a })
  flats.push({ material: duckBody, day: new Color(0xf4efe4), night: new Color(0x6a6878) })
  const ducks = [0, 1, 2].map((i) => {
    const duck = new Group()
    const body = new Mesh(new SphereGeometry(0.16, 8, 6), duckBody)
    body.scale.set(1, 0.7, 1.4)
    const head = new Mesh(new SphereGeometry(0.08, 8, 6), i === 1 ? duckBody : duckHead)
    head.position.set(0, 0.14, 0.18)
    const beak = new Mesh(new ConeGeometry(0.03, 0.08, 5), new MeshBasicMaterial({ color: 0xe7a15a }))
    beak.rotation.x = Math.PI / 2
    beak.position.set(0, 0.13, 0.28)
    duck.add(body, head, beak)
    group.add(duck)
    return { duck, phase: i * 2.1, speed: 0.18 + i * 0.05, r: 0.45 + i * 0.18 }
  })

  const scratch = new Color()
  const UNLIT = new Color(0xd8cdb8)
  let time = 0
  function animate(dt, env) {
    time += dt
    gums.update(dt)
    ripple.offset.y -= dt * 0.05
    pondMat.map.offset.x += dt * 0.01
    for (const d of ducks) {
      const a = time * d.speed + d.phase
      d.duck.position.set(pond.x + Math.cos(a) * pond.rx * d.r, 0.1 + Math.sin(time * 2 + d.phase) * 0.01, pond.z + Math.sin(a) * pond.rz * d.r)
      d.duck.rotation.y = -a
    }
    const lampsOn = env?.lampsOn ?? 0
    const colors = headMesh.instanceColor.array
    for (let i = 0; i < allLanterns.length; i += 1) {
      const lantern = allLanterns[i]
      const p = lantern.phase
      // Paper lanterns breathe and flutter like candles; glass ones hold steadier.
      const wobble = lantern.paper
        ? 0.82 + Math.sin(time * 7.3 + p) * 0.08 + Math.sin(time * 13.1 + p * 2.3) * 0.06 + (Math.sin(time * 1.7 + p) > 0.96 ? -0.25 : 0)
        : 0.94 + Math.sin(time * 3.1 + p) * 0.04
      const level = 0.35 + lampsOn * 2.6 * wobble
      scratch.copy(lantern.color).multiplyScalar(level)
      if (lampsOn < 0.05) scratch.lerp(UNLIT, 0.6)
      colors[i * 3] = scratch.r
      colors[i * 3 + 1] = scratch.g
      colors[i * 3 + 2] = scratch.b
    }
    headMesh.instanceColor.needsUpdate = true
    poolMat.opacity = lampsOn * 0.32
    greenLight.intensity = lampsOn * 5
    bridgeLight.intensity = lampsOn * 3.5 * (0.92 + Math.sin(time * 6.1) * 0.05)
  }

  return { animate }
}
