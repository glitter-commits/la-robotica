import {
  Box3,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from 'three'
import { facePoint } from './places.js'
import { palette } from './palette.js'

const KIND = {
  glass: { wall: 0x8d68a8, roof: 0xb7c8be, night: 0x3a2858, glow: 'grove', awning: 0xc890e0 },
  den: { wall: 0x2a1844, roof: 0x3a2460, night: 0x140c22, glow: 'grove', awning: 0x7a5ac4 },
  shrine: { wall: 0x4a2848, roof: 0xc4a15a, night: 0x241420, glow: 'gold', awning: 0xd4a017 },
  nook: { wall: 0x3c2a56, roof: 0x5c4078, night: 0x1c1228, glow: 'gold', awning: 0x8fbf86 },
  tower: { wall: 0x3a3058, roof: 0xd9d3ea, night: 0x161222, glow: 'gold', awning: 0x8a6ad4 },
  clinic: { wall: 0x4c5c72, roof: 0x6a7c92, night: 0x1a222c, glow: 'ember', awning: 0xf3effa },
  hall: { wall: 0x4e3868, roof: 0x6a4684, night: 0x1a1024, glow: 'gold', awning: 0xf2c4d0 },
  cafe: { wall: 0x5a3a58, roof: 0x7a4e68, night: 0x1c1018, glow: 'ember', awning: 0xe7a15a },
  music: { wall: 0x3a3050, roof: 0x2e2e36, night: 0x14121c, glow: 'grove', awning: 0xb7bcc4 },
  garage: { wall: 0x4a4038, roof: 0x3a342c, night: 0x1a1612, glow: 'ember', awning: 0xecc472 },
  pavilion: { wall: 0x5c3a48, roof: 0x6a4038, night: 0x1c1216, glow: 'ember', awning: 0xc45c6a },
  house: { wall: palette.wall, roof: palette.roof, night: 0x1a1024, glow: 'ember', awning: 0xc890e0 },
}

class Batch {
  constructor(geometry, material, capacity) {
    this.mesh = new InstancedMesh(geometry, material, capacity)
    this.mesh.count = 0
    this.dummy = new Object3D()
    this.capacity = capacity
  }

  add(x, y, z, rotY = 0, sx = 1, sy = 1, sz = 1) {
    const index = this.mesh.count
    if (index >= this.capacity) throw new Error('Town detail batch is full')
    this.dummy.position.set(x, y, z)
    this.dummy.rotation.set(0, rotY, 0)
    this.dummy.scale.set(sx, sy, sz)
    this.dummy.updateMatrix()
    this.mesh.setMatrixAt(index, this.dummy.matrix)
    this.mesh.count = index + 1
  }

  finish(root) {
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.computeBoundingSphere()
    root.add(this.mesh)
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function signMaterial(text) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, 512, 128)
  ctx.fillStyle = '#241433'
  roundRect(ctx, 6, 8, 500, 112, 16)
  ctx.fill()
  ctx.strokeStyle = '#ecc472'
  ctx.lineWidth = 8
  roundRect(ctx, 18, 18, 476, 92, 12)
  ctx.stroke()
  ctx.fillStyle = '#ecc472'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let size = 58
  ctx.font = `600 ${size}px Georgia, Palatino, serif`
  while (ctx.measureText(text).width > 430 && size > 26) {
    size -= 2
    ctx.font = `600 ${size}px Georgia, Palatino, serif`
  }
  ctx.fillText(text, 256, 66)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return new MeshBasicMaterial({ map: texture, transparent: true })
}

function chartMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1a1430'
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = '#ecc472'
  ctx.lineWidth = 3
  ctx.strokeRect(12, 12, 232, 232)
  ctx.beginPath()
  const dots = [
    [48, 60], [90, 40], [140, 70], [188, 48], [70, 120], [120, 110], [170, 130], [210, 100],
    [60, 180], [110, 170], [160, 190], [200, 168], [90, 210], [150, 214],
  ]
  ctx.fillStyle = '#f6e7c2'
  for (const [x, y] of dots) {
    ctx.moveTo(x, y)
    ctx.arc(x, y, 4, 0, Math.PI * 2)
  }
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(48, 60)
  ctx.lineTo(90, 40)
  ctx.lineTo(140, 70)
  ctx.lineTo(120, 110)
  ctx.lineTo(70, 120)
  ctx.lineTo(48, 60)
  ctx.moveTo(170, 130)
  ctx.lineTo(210, 100)
  ctx.lineTo(200, 168)
  ctx.stroke()
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return new MeshBasicMaterial({ map: texture })
}

function plaqueMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#2a2038'
  ctx.fillRect(0, 0, 256, 320)
  ctx.strokeStyle = '#ecc472'
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, 228, 292)
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(128, 250)
  ctx.lineTo(128, 150)
  ctx.lineTo(70, 110)
  ctx.lineTo(48, 60)
  ctx.moveTo(70, 110)
  ctx.lineTo(96, 58)
  ctx.moveTo(128, 150)
  ctx.lineTo(186, 108)
  ctx.lineTo(168, 56)
  ctx.moveTo(186, 108)
  ctx.lineTo(214, 70)
  ctx.moveTo(128, 190)
  ctx.lineTo(78, 200)
  ctx.moveTo(128, 190)
  ctx.lineTo(180, 204)
  ctx.stroke()
  ctx.fillStyle = '#ecc472'
  for (const [x, y] of [
    [128, 250], [128, 150], [70, 110], [48, 60], [96, 58], [186, 108], [168, 56], [214, 70], [78, 200], [180, 204],
  ]) {
    ctx.beginPath()
    ctx.arc(x, y, 7, 0, Math.PI * 2)
    ctx.fill()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return new MeshBasicMaterial({ map: texture })
}

function addBox(parent, material, w, h, d, x, y, z, rotY = 0) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material)
  mesh.position.set(x, y, z)
  mesh.rotation.y = rotY
  parent.add(mesh)
  return mesh
}

function yard(spec, out, lateral = 0) {
  const point = facePoint(spec, out, lateral, 0)
  const group = new Group()
  group.position.set(point.x, 0, point.z)
  group.rotation.y = point.rot
  return group
}

function rememberBox(ctx, object) {
  object.updateWorldMatrix(true, true)
  const bounds = new Box3().setFromObject(object)
  if (bounds.isEmpty()) return
  ctx.obstacles.push({
    minX: bounds.min.x,
    maxX: bounds.max.x,
    minZ: bounds.min.z,
    maxZ: bounds.max.z,
    h: Math.max(0.4, bounds.max.y),
  })
}

function addRoof(group, spec, roofMat, trim, gold) {
  const eaves = new Mesh(new BoxGeometry(spec.w + 0.7, 0.1, spec.d + 0.7), trim)
  eaves.position.y = spec.h + 0.02
  const lip = new Mesh(new BoxGeometry(spec.w + 0.82, 0.045, spec.d + 0.82), gold)
  lip.position.y = spec.h + 0.08
  group.add(eaves, lip)
  if (spec.kind === 'tower') return
  const rise = spec.kind === 'shrine' ? 1.15 : Math.min(1.25, Math.max(spec.w, spec.d) * 0.22)
  const roof = new Mesh(new ConeGeometry(1, rise, 4), roofMat)
  roof.scale.set(spec.w * 0.78, 1, spec.d * 0.78)
  roof.rotation.y = Math.PI / 4
  roof.position.y = spec.h + 0.1 + rise / 2
  group.add(roof)
  if (spec.kind === 'shrine' || spec.kind === 'hall') {
    const upperRise = rise * 0.7
    const upper = new Mesh(new ConeGeometry(1, upperRise, 4), roofMat)
    upper.scale.set(spec.w * 0.46, 1, spec.d * 0.46)
    upper.rotation.y = Math.PI / 4
    upper.position.y = spec.h + rise * 0.85 + upperRise / 2
    group.add(upper)
  }
}

function addChimney(group, spec, stone, trim) {
  const stack = new Mesh(new BoxGeometry(0.4, 0.85, 0.4), stone)
  stack.position.set(spec.w * 0.26, spec.h + 1.35, -spec.d * 0.18)
  const cap = new Mesh(new BoxGeometry(0.56, 0.08, 0.56), trim)
  cap.position.set(stack.position.x, spec.h + 1.8, stack.position.z)
  group.add(stack, cap)
}

function addDome(group, spec, roofMat, pearl) {
  const drum = new Mesh(new CylinderGeometry(spec.w * 0.34, spec.w * 0.4, 0.7, 12), roofMat)
  drum.position.y = spec.h + 0.45
  const dome = new Mesh(new SphereGeometry(spec.w * 0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), pearl)
  dome.position.y = spec.h + 0.8
  group.add(drum, dome)
}

function addCross(group, spec) {
  const white = new MeshBasicMaterial({ color: 0xf3effa })
  const upright = new Mesh(new BoxGeometry(0.12, 0.7, 0.08), white)
  const arm = new Mesh(new BoxGeometry(0.46, 0.12, 0.08), white)
  upright.position.y = spec.h + 1.15
  arm.position.y = spec.h + 1.28
  group.add(upright, arm)
}

function addFinial(group, spec, gold) {
  const coin = new Mesh(new TorusGeometry(0.42, 0.07, 8, 16), gold)
  coin.rotation.x = Math.PI / 2
  coin.position.y = spec.h + 1.7
  group.add(coin)
}

function addWindows(ctx, spec, glow) {
  if (spec.kind === 'pavilion') return
  const rows = spec.h > 3.05 ? [spec.h * 0.42, spec.h * 0.72] : [spec.h * 0.58]
  let laterals = [-0.62, 0.62]
  if (spec.kind === 'garage') laterals = [-2.35]
  else if (spec.w > 6.2) laterals = [-2.15, -1.05, 1.05, 2.15]
  else if (spec.w > 4.4) laterals = [-1.05, 1.05]
  const paneW = spec.kind === 'glass' ? 0.7 : 0.46
  const paneH = spec.kind === 'glass' ? 0.86 : 0.6
  for (const y of rows) {
    for (const lateral of laterals) {
      if (spec.kind !== 'garage' && Math.abs(lateral) < 0.25 && y < spec.h * 0.55) continue
      const pane = facePoint(spec, 0.045, lateral, y)
      ctx.panes[glow].add(pane.x, pane.y, pane.z, pane.rot, paneW, paneH, 1)
      const frame = facePoint(spec, 0.02, lateral, y)
      ctx.frames.add(frame.x, frame.y, frame.z, frame.rot, paneW + 0.12, paneH + 0.12, 0.07)
      const sill = facePoint(spec, 0.1, lateral, y - paneH / 2 - 0.04)
      ctx.sills.add(sill.x, sill.y, sill.z, sill.rot, paneW + 0.24, 0.07, 0.16)
      const left = facePoint(spec, 0.07, lateral - paneW / 2 - 0.1, y)
      const right = facePoint(spec, 0.07, lateral + paneW / 2 + 0.1, y)
      ctx.shutters.add(left.x, left.y, left.z, left.rot, 0.1, paneH * 0.92, 0.05)
      ctx.shutters.add(right.x, right.y, right.z, right.rot, 0.1, paneH * 0.92, 0.05)
    }
  }
}

function addDoor(ctx, spec, dark, stone, trim) {
  if (spec.kind === 'garage') {
    const bay = facePoint(spec, -0.08, 0.7, 1.05)
    addBox(ctx.root, dark, 2.5, 1.9, 0.2, bay.x, bay.y, bay.z, bay.rot)
    const side = facePoint(spec, -0.05, -2.15, 0.8)
    addBox(ctx.root, dark, 0.7, 1.45, 0.16, side.x, side.y, side.z, side.rot)
  } else {
    const door = facePoint(spec, -0.05, 0, 0.78)
    addBox(ctx.root, dark, 0.78, 1.5, 0.14, door.x, door.y, door.z, door.rot)
    const frame = facePoint(spec, 0.02, 0, 0.8)
    addBox(ctx.root, trim, 0.98, 1.7, 0.06, frame.x, frame.y, frame.z, frame.rot)
  }
  const stepA = facePoint(spec, 0.42, 0, 0.08)
  const stepB = facePoint(spec, 0.78, 0, 0.18)
  addBox(ctx.root, stone, spec.kind === 'garage' ? 3.1 : 1.35, 0.12, 0.46, stepA.x, stepA.y, stepA.z, stepA.rot)
  addBox(ctx.root, stone, spec.kind === 'garage' ? 3.4 : 1.7, 0.12, 0.42, stepB.x, stepB.y, stepB.z, stepB.rot)
}

function addAwning(ctx, spec, material) {
  const point = facePoint(spec, 0.55, spec.kind === 'garage' ? 0.7 : 0, 1.72)
  const width = spec.kind === 'garage' ? 2.8 : spec.kind === 'hall' ? 2.4 : 1.55
  addBox(ctx.root, material, width, 0.07, 0.85, point.x, point.y, point.z, point.rot)
}

function addSign(ctx, spec, trim) {
  const point = facePoint(spec, 0.42, 0, spec.h + 0.02)
  const group = new Group()
  group.position.set(point.x, point.y, point.z)
  group.rotation.y = point.rot
  const arm = new Mesh(new BoxGeometry(0.08, 0.08, 0.62), trim)
  arm.position.z = 0.28
  const board = new Mesh(new BoxGeometry(1.9, 0.52, 0.08), trim)
  board.position.set(0, -0.32, 0.62)
  const face = new Mesh(new PlaneGeometry(1.78, 0.4), signMaterial(spec.name))
  face.position.set(0, -0.32, 0.67)
  const back = face.clone()
  back.rotation.y = Math.PI
  back.position.z = 0.57
  group.add(arm, board, face, back)
  ctx.root.add(group)
}

function addBody(ctx, spec, wall, trim) {
  const group = new Group()
  group.position.set(spec.x, 0, spec.z)
  if (spec.kind === 'pavilion') {
    const skirt = new Mesh(new BoxGeometry(spec.w, 0.78, spec.d), wall)
    skirt.position.y = 0.39
    group.add(skirt)
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const post = new Mesh(new CylinderGeometry(0.08, 0.1, spec.h, 6), trim)
      post.position.set(sx * (spec.w / 2 - 0.15), spec.h / 2, sz * (spec.d / 2 - 0.15))
      group.add(post)
    }
  } else {
    const body = new Mesh(new BoxGeometry(spec.w, spec.h, spec.d), wall)
    body.position.y = spec.h / 2
    group.add(body)
    const foot = new Mesh(new BoxGeometry(spec.w + 0.2, 0.16, spec.d + 0.2), trim)
    foot.position.y = 0.08
    group.add(foot)
  }
  ctx.root.add(group)
  ctx.obstacles.push({
    minX: spec.x - spec.w / 2,
    maxX: spec.x + spec.w / 2,
    minZ: spec.z - spec.d / 2,
    maxZ: spec.z + spec.d / 2,
    h: spec.h + 1.3,
  })
  return group
}

function wheel(parent, material, x, y, z) {
  const mesh = new Mesh(new CylinderGeometry(0.28, 0.28, 0.16, 10), material)
  mesh.rotation.z = Math.PI / 2
  mesh.position.set(x, y, z)
  parent.add(mesh)
}

function addTruck(ctx, spec) {
  const group = yard(spec, 3.4, 2.5)
  const dust = new Mesh(new CylinderGeometry(2.4, 2.6, 0.04, 16), ctx.flat(0x4a3c32, 0x1c1612))
  dust.position.y = 0.03
  group.add(dust)
  const bodyMat = ctx.flat(0x3a342c, 0x16120e)
  const cabMat = ctx.flat(0x2a241c, 0x100e0c)
  const dark = ctx.bright(0x1a1a1a)
  const chassis = addBox(group, bodyMat, 1.15, 0.45, 2.5, 0, 0.62, 0)
  addBox(group, cabMat, 1.05, 0.55, 1.05, 0, 1.05, -0.55)
  addBox(group, ctx.gold, 1.18, 0.08, 2.2, 0, 0.78, 0.1)
  const glass = new Mesh(new BoxGeometry(0.9, 0.32, 0.08), ctx.glows.ember)
  glass.position.set(0, 1.12, -0.05)
  group.add(glass)
  for (const [x, z] of [[-0.55, 0.75], [0.55, 0.75], [-0.55, -0.8], [0.55, -0.8]]) {
    wheel(group, dark, x, 0.28, z)
  }
  ctx.root.add(group)
  rememberBox(ctx, chassis)
}

function addBench(parent, wood, x, z, rot) {
  const group = new Group()
  addBox(group, wood, 1.25, 0.08, 0.36, 0, 0.46, 0)
  addBox(group, wood, 0.08, 0.46, 0.32, -0.5, 0.23, 0)
  addBox(group, wood, 0.08, 0.46, 0.32, 0.5, 0.23, 0)
  addBox(group, wood, 1.25, 0.36, 0.07, 0, 0.74, -0.16)
  group.position.set(x, 0, z)
  group.rotation.y = rot
  parent.add(group)
  return group
}

function addFilmKit(ctx, spec, lateral = 0) {
  const group = yard(spec, 3.1, lateral)
  const black = ctx.flat(0x241820, 0x100c10)
  const metal = ctx.flat(0x6a646c, 0x2a2830)
  const leg = new CylinderGeometry(0.03, 0.035, 1.15, 5)
  for (const angle of [0, 2.1, 4.2]) {
    const mesh = new Mesh(leg, metal)
    mesh.position.set(Math.cos(angle) * 0.28, 0.55, Math.sin(angle) * 0.28)
    mesh.rotation.z = Math.cos(angle) * 0.18
    group.add(mesh)
  }
  addBox(group, black, 0.28, 0.2, 0.42, 0, 1.15, 0)
  const lens = new Mesh(new CylinderGeometry(0.08, 0.1, 0.28, 8), ctx.bright(0x111111))
  lens.rotation.x = Math.PI / 2
  lens.position.set(0, 1.16, 0.28)
  group.add(lens)
  ctx.root.add(group)
}

function addStudioLight(ctx, spec, lateral) {
  const group = yard(spec, 2.6, lateral)
  const stand = new Mesh(new CylinderGeometry(0.04, 0.05, 1.7, 6), ctx.flat(0x2c2c30, 0x121214))
  stand.position.y = 0.85
  const head = new Mesh(new CylinderGeometry(0.22, 0.26, 0.28, 8), ctx.flat(0x3a3a40, 0x16161a))
  head.position.y = 1.75
  const bulb = new Mesh(new CircleGeometry(0.18, 10), ctx.glows.gold)
  bulb.rotation.x = -0.4
  bulb.position.set(0, 1.75, 0.15)
  group.add(stand, head, bulb)
  ctx.root.add(group)
}

function addClapper(ctx, spec) {
  const group = yard(spec, 2.2, 1.5)
  const board = ctx.flat(0x16141a, 0x0c0c10)
  const white = ctx.bright(0xf3effa)
  addBox(group, board, 0.46, 0.06, 0.36, 0, 0.55, 0)
  addBox(group, white, 0.46, 0.05, 0.1, 0, 0.64, -0.1)
  addBox(group, board, 0.08, 0.05, 0.1, -0.12, 0.64, -0.1)
  addBox(group, board, 0.08, 0.05, 0.1, 0.12, 0.64, -0.1)
  ctx.root.add(group)
}

function addBookCart(ctx, spec) {
  const group = yard(spec, 2.8, 1.7)
  const wood = ctx.flat(0x6b5344, 0x3a2a22)
  addBox(group, wood, 0.7, 0.08, 1.1, 0, 0.48, 0)
  addBox(group, wood, 0.08, 0.42, 1.05, -0.32, 0.7, 0)
  addBox(group, wood, 0.08, 0.42, 1.05, 0.32, 0.7, 0)
  const colors = [0x6e8f6a, 0xecc472, 0x55386f, 0x8a5a3a, 0xc890e0]
  colors.forEach((color, index) => {
    addBox(group, ctx.flat(color, 0x2a2030), 0.42, 0.08, 0.28, 0, 0.58 + index * 0.09, -0.15 + (index % 2) * 0.3)
  })
  const dark = ctx.bright(0x222222)
  wheel(group, dark, -0.28, 0.16, 0.4)
  wheel(group, dark, 0.28, 0.16, 0.4)
  wheel(group, dark, -0.28, 0.16, -0.4)
  wheel(group, dark, 0.28, 0.16, -0.4)
  ctx.root.add(group)
  const benchAt = facePoint(spec, 2.6, -1.6)
  addBench(ctx.root, wood, benchAt.x, benchAt.z, benchAt.rot)
}

function addTelescope(ctx, spec) {
  const group = yard(spec, 2.8, 1.4)
  const brass = ctx.flat(0xc4a15a, 0x5a4020)
  const metal = ctx.flat(0x4a4458, 0x1c1824)
  for (const angle of [0.4, 2.5, 4.6]) {
    const leg = new Mesh(new CylinderGeometry(0.03, 0.04, 1.2, 5), metal)
    leg.position.set(Math.cos(angle) * 0.32, 0.55, Math.sin(angle) * 0.32)
    group.add(leg)
  }
  const tube = new Mesh(new CylinderGeometry(0.09, 0.12, 0.9, 8), brass)
  tube.rotation.z = Math.PI / 2.4
  tube.position.y = 1.25
  group.add(tube)
  ctx.root.add(group)
  const chart = yard(spec, 2.4, -1.5)
  addBox(chart, ctx.flat(0x6b5344, 0x3a2a22), 0.08, 1.15, 0.08, -0.28, 0.58, 0)
  addBox(chart, ctx.flat(0x6b5344, 0x3a2a22), 0.08, 1.15, 0.08, 0.28, 0.58, 0)
  const board = new Mesh(new PlaneGeometry(0.7, 0.85), chartMaterial())
  board.position.y = 1.15
  chart.add(board)
  ctx.root.add(chart)
}

function addSpeakers(ctx, spec) {
  const group = yard(spec, 2.8, 0)
  const cab = ctx.flat(0x2a2a30, 0x121216)
  const cone = ctx.bright(0xecc472)
  for (const x of [-0.7, 0.7]) {
    addBox(group, cab, 0.55, 0.9, 0.4, x, 0.5, 0)
    const woofer = new Mesh(new CylinderGeometry(0.16, 0.16, 0.04, 10), cone)
    woofer.rotation.x = Math.PI / 2
    woofer.position.set(x, 0.42, 0.22)
    const tweet = woofer.clone()
    tweet.scale.setScalar(0.45)
    tweet.position.y = 0.78
    group.add(woofer, tweet)
  }
  const deck = yard(spec, 2.2, -1.7)
  addBox(deck, ctx.flat(0x3a3050, 0x161222), 1.1, 0.12, 0.42, 0, 0.78, 0)
  addBox(deck, ctx.flat(0x6b5344, 0x2a2018), 1.2, 0.08, 0.55, 0, 0.68, 0)
  for (let i = 0; i < 8; i += 1) {
    addBox(deck, ctx.bright(i % 2 ? 0xf3effa : 0x241433), 0.08, 0.05, 0.28, -0.42 + i * 0.12, 0.88, 0)
  }
  ctx.root.add(group, deck)
}

function addCrates(ctx, spec) {
  const group = yard(spec, 2.7, 1.2)
  const wood = ctx.flat(0x6b5344, 0x3a2a22)
  addBox(group, wood, 0.7, 0.45, 0.5, -0.45, 0.25, 0)
  addBox(group, wood, 0.7, 0.45, 0.5, 0.4, 0.25, 0.1)
  const vinyl = ctx.bright(0x1a1a1a)
  const label = ctx.flat(0xc45c4a, 0x4a2018)
  for (const [x, z] of [[-0.45, 0.05], [-0.45, -0.08], [0.4, 0.12], [0.4, -0.02]]) {
    const disc = new Mesh(new CylinderGeometry(0.16, 0.16, 0.02, 10), vinyl)
    disc.position.set(x, 0.52, z)
    const center = new Mesh(new CylinderGeometry(0.05, 0.05, 0.03, 8), label)
    center.position.set(x, 0.54, z)
    group.add(disc, center)
  }
  const amp = yard(spec, 2.3, -1.5)
  addBox(amp, ctx.flat(0x2a241c, 0x120e0c), 0.7, 0.85, 0.45, 0, 0.45, 0)
  const grille = new Mesh(new PlaneGeometry(0.5, 0.55), ctx.bright(0xc4a15a))
  grille.position.set(0, 0.5, 0.24)
  amp.add(grille)
  ctx.root.add(group, amp)
}

function addVanity(ctx, spec) {
  const group = yard(spec, 2.6, 1.5)
  const blush = ctx.flat(0xd8b0c4, 0x5a3048)
  const wood = ctx.flat(0x6b5344, 0x3a2a22)
  addBox(group, wood, 1.05, 0.08, 0.48, 0, 0.72, 0)
  addBox(group, wood, 0.08, 0.7, 0.4, -0.42, 0.36, 0)
  addBox(group, wood, 0.08, 0.7, 0.4, 0.42, 0.36, 0)
  addBox(group, blush, 0.7, 0.9, 0.06, 0, 1.25, -0.18)
  const mirror = new Mesh(new PlaneGeometry(0.52, 0.7), ctx.bright(0xf7f4ea))
  mirror.position.set(0, 1.28, -0.14)
  group.add(mirror)
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2
    const bulb = new Mesh(new SphereGeometry(0.045, 6, 5), ctx.glows.gold)
    bulb.position.set(Math.cos(angle) * 0.32, 1.28 + Math.sin(angle) * 0.4, -0.1)
    group.add(bulb)
  }
  const pot = new Mesh(new CylinderGeometry(0.12, 0.16, 0.22, 6), ctx.flat(0xc4a15a, 0x4a3818))
  pot.position.set(-1.1, 0.12, 0.2)
  const leaf = new Mesh(new SphereGeometry(0.28, 7, 5), ctx.flat(0x6e8f62, 0x2a4030))
  leaf.position.set(-1.1, 0.4, 0.2)
  group.add(pot, leaf)
  ctx.root.add(group)
}

function addDumplingPatio(ctx, spec) {
  const group = yard(spec, 3, 0)
  const wood = ctx.flat(0x6b4030, 0x3a2418)
  const red = ctx.flat(0x8a3038, 0x3a1418)
  addBox(group, wood, 1.2, 0.08, 0.7, 0, 0.42, 0)
  addBox(group, wood, 0.08, 0.4, 0.08, -0.5, 0.2, -0.28)
  addBox(group, wood, 0.08, 0.4, 0.08, 0.5, 0.2, -0.28)
  addBox(group, wood, 0.08, 0.4, 0.08, -0.5, 0.2, 0.28)
  addBox(group, wood, 0.08, 0.4, 0.08, 0.5, 0.2, 0.28)
  const steamer = new Mesh(new CylinderGeometry(0.16, 0.18, 0.22, 8), ctx.bright(0xf3effa))
  steamer.position.set(-0.2, 0.58, 0)
  const lid = new Mesh(new CylinderGeometry(0.17, 0.16, 0.05, 8), red)
  lid.position.set(-0.2, 0.72, 0)
  const steamerB = steamer.clone()
  steamerB.position.x = 0.22
  steamerB.scale.setScalar(0.8)
  group.add(steamer, lid, steamerB)
  for (const x of [-1.3, 0, 1.3]) {
    const post = new Mesh(new CylinderGeometry(0.03, 0.04, 1.3, 5), red)
    post.position.set(x, 0.65, -0.7)
    const lamp = new Mesh(new SphereGeometry(0.12, 8, 6), ctx.glows.gold)
    lamp.position.set(x, 1.35, -0.7)
    group.add(post, lamp)
  }
  ctx.root.add(group)
}

function addClinicPorch(ctx, spec) {
  const group = yard(spec, 1.5, 0)
  const white = ctx.flat(0xe4e0ea, 0x6a6878)
  const rail = ctx.flat(0xd7d2cc, 0x4a4844)
  for (const x of [-1.15, 1.15]) {
    const post = new Mesh(new CylinderGeometry(0.07, 0.08, 1.7, 6), white)
    post.position.set(x, 0.85, 0)
    group.add(post)
  }
  addBox(group, rail, 2.2, 0.08, 0.08, 0, 0.55, 0.35)
  addBox(group, white, 2.5, 0.08, 0.7, 0, 1.7, 0.1)
  ctx.root.add(group)
}

function addPortico(ctx, spec) {
  const group = yard(spec, 1.6, -1.6)
  const blush = ctx.flat(0xf2c4d0, 0x6a4050)
  const white = ctx.flat(0xf7f2ea, 0x6a6560)
  for (const x of [-1.3, -0.45, 0.45, 1.3]) {
    const column = new Mesh(new CylinderGeometry(0.08, 0.1, 2.15, 8), white)
    column.position.set(x, 1.05, 0)
    group.add(column)
  }
  addBox(group, blush, 3.1, 0.14, 0.7, 0, 2.15, 0)
  addBox(group, blush, 2.2, 0.28, 0.5, 0, 2.38, 0)
  ctx.root.add(group)
  const hub = yard(spec, 2.4, 3.3)
  addBox(hub, ctx.bright(0xf4f1ea), 1.15, 0.9, 0.45, 0, 0.7, 0)
  addBox(hub, ctx.flat(0x2a241c, 0x100e0c), 1.25, 0.12, 0.55, 0, 0.2, 0)
  const screen = new Mesh(new PlaneGeometry(0.7, 0.4), ctx.glows.gold)
  screen.position.set(0, 0.85, 0.24)
  const mast = new Mesh(new CylinderGeometry(0.04, 0.05, 0.8, 6), ctx.bright(0xf4f1ea))
  mast.position.set(0.7, 1.4, 0)
  const beacon = new Mesh(new SphereGeometry(0.1, 8, 6), ctx.glows.gold)
  beacon.position.set(0.7, 1.85, 0)
  hub.add(screen, mast, beacon)
  ctx.root.add(hub)
}

function addPlaque(ctx, spec) {
  const group = yard(spec, 2.2, 1.3)
  const stone = ctx.flat(0x6e6278, 0x2a2430)
  addBox(group, stone, 0.7, 0.12, 0.4, 0, 0.06, 0)
  const board = new Mesh(new BoxGeometry(0.62, 0.9, 0.06), stone)
  board.position.y = 0.6
  const face = new Mesh(new PlaneGeometry(0.5, 0.72), plaqueMaterial())
  face.position.set(0, 0.62, 0.04)
  group.add(board, face)
  ctx.root.add(group)
}

function addTerminal(ctx, spec) {
  const group = yard(spec, 2.5, -1.8)
  const desk = ctx.flat(0x3c2a56, 0x1a1228)
  addBox(group, desk, 1.15, 0.08, 0.55, 0, 0.74, 0)
  addBox(group, desk, 0.08, 0.74, 0.5, -0.5, 0.37, 0)
  addBox(group, desk, 0.08, 0.74, 0.5, 0.5, 0.37, 0)
  addBox(group, ctx.flat(0x241433, 0x100818), 0.7, 0.42, 0.06, 0, 1.12, -0.12)
  const screen = new Mesh(new PlaneGeometry(0.58, 0.3), ctx.glows.grove)
  screen.position.set(0, 1.12, -0.08)
  addBox(group, ctx.bright(0xd7d2cc), 0.55, 0.04, 0.18, 0, 0.8, 0.1)
  group.add(screen)
  ctx.root.add(group)
  const table = yard(spec, 3.2, 1.5)
  const top = ctx.flat(0x6b5344, 0x3a2a22)
  addBox(table, top, 0.9, 0.08, 0.9, 0, 0.7, 0)
  addBox(table, top, 0.08, 0.7, 0.08, 0, 0.35, 0)
  const stool = new Mesh(new CylinderGeometry(0.16, 0.16, 0.08, 8), top)
  stool.position.set(0.7, 0.45, 0.15)
  table.add(stool)
  ctx.root.add(table)
}

function addDenKit(ctx, spec) {
  const group = yard(spec, 2.3, 1.2)
  const crystalMat = ctx.bright(palette.grove)
  for (const [x, s] of [[-0.2, 1], [0.25, 0.7], [0.05, 0.45]]) {
    const gem = new Mesh(new ConeGeometry(0.1 * s, 0.38 * s, 5), crystalMat)
    gem.position.set(x, 0.2 * s, 0)
    group.add(gem)
  }
  const bottle = new Mesh(new CylinderGeometry(0.05, 0.07, 0.22, 6), ctx.bright(0x9fd4ea))
  bottle.position.set(-0.55, 0.12, 0.1)
  const candle = new Mesh(new CylinderGeometry(0.05, 0.05, 0.16, 6), ctx.flat(0xf3effa, 0x6a6870))
  candle.position.set(0.55, 0.1, 0)
  const flame = new Mesh(new SphereGeometry(0.04, 6, 5), ctx.glows.gold)
  flame.position.set(0.55, 0.22, 0)
  group.add(bottle, candle, flame)
  ctx.root.add(group)
}

function addNookKit(ctx, spec) {
  const group = yard(spec, 2.2, 0.8)
  const wood = ctx.flat(0x6b5344, 0x3a2a22)
  addBox(group, wood, 0.55, 0.9, 0.08, 0, 0.5, 0)
  addBox(group, ctx.flat(0x8fbf86, 0x2a4030), 0.4, 0.08, 0.28, 0, 0.7, 0.08)
  addBox(group, ctx.flat(0xecc472, 0x5a4020), 0.36, 0.06, 0.24, 0.05, 0.82, 0.08)
  const ring = new Mesh(new TorusGeometry(0.12, 0.025, 6, 12), ctx.gold)
  ring.position.set(-0.45, 0.9, 0.1)
  group.add(ring)
  ctx.root.add(group)
}

function addSeshLanterns(ctx, spec) {
  const group = yard(spec, 1.8, 0)
  for (const x of [-0.8, 0.8]) {
    const cord = new Mesh(new CylinderGeometry(0.02, 0.02, 0.4, 4), ctx.flat(0x2a1a38, 0x120810))
    cord.position.set(x, 2.1, 0)
    const lamp = new Mesh(new SphereGeometry(0.1, 8, 6), ctx.glows.ember)
    lamp.position.set(x, 1.85, 0)
    group.add(cord, lamp)
  }
  ctx.root.add(group)
}

const PROP_KITS = {
  workshop: (ctx, spec) => addTruck(ctx, spec),
  editing: (ctx, spec) => {
    addFilmKit(ctx, spec, -0.4)
    addStudioLight(ctx, spec, -2)
    addClapper(ctx, spec)
  },
  creative: (ctx, spec) => addStudioLight(ctx, spec, 1.2),
  library: (ctx, spec) => addBookCart(ctx, spec),
  observatory: (ctx, spec) => addTelescope(ctx, spec),
  studio: (ctx, spec) => addSpeakers(ctx, spec),
  'record-shop': (ctx, spec) => addCrates(ctx, spec),
  greenhouse: (ctx, spec) => addVanity(ctx, spec),
  wealth: (ctx, spec) => addDumplingPatio(ctx, spec),
  clinic: (ctx, spec) => addClinicPorch(ctx, spec),
  'town-hall': (ctx, spec) => addPortico(ctx, spec),
  records: (ctx, spec) => addPlaque(ctx, spec),
  cafe: (ctx, spec) => addTerminal(ctx, spec),
  den: (ctx, spec) => addDenKit(ctx, spec),
  nook: (ctx, spec) => addNookKit(ctx, spec),
  sesh: (ctx, spec) => addSeshLanterns(ctx, spec),
}

export function furnishTown(ctx, buildings) {
  const trim = ctx.flat(0x2a1a38, 0x120810)
  const stone = ctx.flat(0x6e6278, 0x2c2634)
  const dark = ctx.flat(0x241428, 0x100810)
  const unit = new BoxGeometry(1, 1, 1)
  const pane = new PlaneGeometry(1, 1)
  ctx.frames = new Batch(unit, trim, 500)
  ctx.sills = new Batch(unit, stone, 500)
  ctx.shutters = new Batch(unit, ctx.flat(0x3a2848, 0x1a1224), 500)
  ctx.panes = {
    ember: new Batch(pane, ctx.glows.ember, 400),
    grove: new Batch(pane, ctx.glows.grove, 400),
    gold: new Batch(pane, ctx.glows.gold, 400),
  }
  for (const spec of buildings) {
    const colors = KIND[spec.kind] ?? KIND.house
    const wall = ctx.flat(colors.wall, colors.night)
    const roofMat = ctx.flat(colors.roof, colors.night)
    const group = addBody(ctx, spec, wall, trim)
    addRoof(group, spec, roofMat, trim, ctx.gold)
    if (spec.kind === 'tower') addDome(group, spec, roofMat, ctx.bright(0xf3effa))
    if (spec.kind === 'clinic') addCross(group, spec)
    if (spec.kind === 'shrine') addFinial(group, spec, ctx.gold)
    if (spec.kind !== 'tower' && spec.kind !== 'glass' && spec.kind !== 'pavilion' && spec.kind !== 'shrine') {
      addChimney(group, spec, stone, trim)
    }
    addDoor(ctx, spec, dark, stone, trim)
    addAwning(ctx, spec, ctx.flat(colors.awning, colors.night))
    addWindows(ctx, spec, colors.glow)
    addSign(ctx, spec, trim)
  }
  ctx.frames.finish(ctx.root)
  ctx.sills.finish(ctx.root)
  ctx.shutters.finish(ctx.root)
  for (const batch of Object.values(ctx.panes)) batch.finish(ctx.root)
  for (const spec of buildings) {
    const kit = PROP_KITS[spec.id]
    if (kit) kit(ctx, spec)
  }
}

export function makeBench(wood, x, z, rot) {
  const group = new Group()
  addBench(group, wood, 0, 0, 0)
  group.position.set(x, 0, z)
  group.rotation.y = rot
  return group
}
