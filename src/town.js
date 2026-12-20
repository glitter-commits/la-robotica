import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PCFSoftShadowMap,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import { buildings, facePoint } from './places.js'
import { palette } from './palette.js'
import { furnishTown, makeBench } from './yards.js'
import { onLane } from './lane-layout.js'
import { buildLanternLane, softPoolTexture } from './lantern-lane.js'
import { createSky } from './sky.js'

function mulberry32(seed) {
  return function rand() {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function blocked(x, z, pad) {
  if (Math.hypot(x, z) < 8.2) return true
  if (onLane(x, z, pad)) return true
  return buildings.some((building) => {
    const dx = Math.abs(x - building.x) - building.w / 2
    const dz = Math.abs(z - building.z) - building.d / 2
    const gap = dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz)
    return gap < pad
  })
}

export function createTown(scene) {
  const sky = new Color(palette.sky)
  scene.background = sky
  scene.fog = new Fog(palette.sky, 45, 150)
  const skyDome = createSky()
  scene.add(skyDome.dome)

  const root = new Group()
  const obstacles = []
  const flats = []
  const flames = []
  const glows = {
    ember: new MeshStandardMaterial({
      color: 0x4a3020,
      emissive: 0xffc27a,
      emissiveIntensity: 0.25,
      roughness: 0.45,
    }),
    grove: new MeshStandardMaterial({
      color: 0x3a2850,
      emissive: 0xe4c4ff,
      emissiveIntensity: 0.25,
      roughness: 0.45,
    }),
    gold: new MeshStandardMaterial({
      color: 0x4a3a22,
      emissive: 0xffe2a8,
      emissiveIntensity: 0.25,
      roughness: 0.4,
    }),
  }
  const brightCache = new Map()

  // Lit (Lambert) so the sun, shadows and lanterns read on everything; cycle.js still eases
  // each colour toward its night shade after dark so the purple night look stays.
  function flat(color, night) {
    const material = new MeshLambertMaterial({ color })
    flats.push({ material, day: new Color(color), night: new Color(night) })
    return material
  }

  function bright(color) {
    const cached = brightCache.get(color)
    if (cached) return cached
    const material = new MeshBasicMaterial({ color })
    brightCache.set(color, material)
    return material
  }

  const ground = new Mesh(new PlaneGeometry(420, 420), flat(0x7a8452, 0x100818))
  ground.rotation.x = -Math.PI / 2
  root.add(ground)

  const plaza = new Mesh(new CircleGeometry(8, 48), flat(0x8a7c8e, 0x1a1028))
  plaza.rotation.x = -Math.PI / 2
  plaza.position.y = 0.02
  root.add(plaza)

  const innerRing = new Mesh(new RingGeometry(8.05, 9.15, 56), flat(0xb3a592, 0x2a2234))
  innerRing.rotation.x = -Math.PI / 2
  innerRing.position.y = 0.025
  root.add(innerRing)

  const boulevard = new Mesh(new RingGeometry(14.4, 16.6, 64), flat(0xa89478, 0x241428))
  boulevard.rotation.x = -Math.PI / 2
  boulevard.position.y = 0.02
  root.add(boulevard)

  const outerRoad = new Mesh(new RingGeometry(23.4, 25.5, 72), flat(0x625c68, 0x1c1228))
  outerRoad.rotation.x = -Math.PI / 2
  outerRoad.position.y = 0.018
  root.add(outerRoad)

  const spokeMat = flat(0xa89478, 0x241428)
  const spokeEdge = flat(0x6a5e58, 0x140c1c)
  for (const spec of buildings) {
    const angle = Math.atan2(spec.x, spec.z)
    const outer = Math.max(10, Math.hypot(spec.x, spec.z) - Math.max(spec.w, spec.d) * 0.45 - 1.2)
    const inner = 9.1
    const length = Math.max(2, outer - inner)
    const mid = inner + length / 2
    const edge = new Mesh(new BoxGeometry(2.55, 0.03, length), spokeEdge)
    const path = new Mesh(new BoxGeometry(1.7, 0.045, length), spokeMat)
    edge.position.set(Math.sin(angle) * mid, 0.03, Math.cos(angle) * mid)
    path.position.set(Math.sin(angle) * mid, 0.045, Math.cos(angle) * mid)
    edge.rotation.y = angle
    path.rotation.y = angle
    root.add(edge, path)
  }

  const rand = mulberry32(20261216)
  const cobble = new InstancedMesh(new CircleGeometry(0.34, 5), flat(0x9a8ca0, 0x22182e), 120)
  const cobbleDummy = new Object3D()
  let cobbleCount = 0
  while (cobbleCount < 120) {
    const angle = rand() * Math.PI * 2
    const radius = 2.1 + rand() * 5.4
    const x = Math.sin(angle) * radius
    const z = Math.cos(angle) * radius
    cobbleDummy.position.set(x, 0.04, z)
    cobbleDummy.rotation.set(-Math.PI / 2, 0, rand() * Math.PI)
    cobbleDummy.scale.setScalar(0.75 + rand() * 0.6)
    cobbleDummy.updateMatrix()
    cobble.setMatrixAt(cobbleCount, cobbleDummy.matrix)
    cobbleCount += 1
  }
  cobble.count = cobbleCount
  cobble.instanceMatrix.needsUpdate = true
  cobble.computeBoundingSphere()
  root.add(cobble)

  const gold = bright(palette.gold)
  const basinMat = flat(0x6e6278, 0x2a2430)
  const basin = new Mesh(new CylinderGeometry(1.7, 1.85, 0.42, 18), basinMat)
  basin.position.y = 0.21
  const rim = new Mesh(new TorusGeometry(1.72, 0.09, 8, 28), gold)
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.44
  const water = new Mesh(new CircleGeometry(1.35, 20), flat(0x6a88a8, 0x243448))
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.4
  const pillar = new Mesh(new CylinderGeometry(0.18, 0.26, 1.7, 8), basinMat)
  pillar.position.y = 1.15
  const lantern = new Mesh(new SphereGeometry(0.32, 14, 12), glows.gold)
  lantern.position.y = 2.15
  const cap = new Mesh(new ConeGeometry(0.4, 0.32, 6), bright(palette.gold))
  cap.position.y = 2.48
  root.add(basin, rim, water, pillar, lantern, cap)
  obstacles.push({ minX: -1.55, maxX: 1.55, minZ: -1.55, maxZ: 1.55, h: 2.6 })

  furnishTown({ root, flat, bright, glows, gold, obstacles }, buildings)

  const trunkMat = flat(0xd9cbb8, 0x6a5e54)
  const pineTrunk = flat(0x6b5344, 0x2e241c)
  const oakMat = flat(0x7f946c, 0x314038)
  const pineMat = flat(0x3e5c48, 0x1c3028)
  const willowMat = flat(0x6d8a78, 0x2a4038)
  const trees = []
  function tryTree(x, z, kind) {
    if (Math.abs(x) > 36 || Math.abs(z) > 36) return
    if (blocked(x, z, 1.7)) return
    trees.push({ x, z, kind, scale: 0.85 + rand() * 0.55 })
  }
  for (const spec of buildings) {
    const angle = Math.atan2(spec.x, spec.z)
    for (const side of [-1, 1]) {
      for (let radius = 11; radius < 30; radius += 3.3) {
        const x = Math.sin(angle) * radius + Math.cos(angle) * side * 2.7
        const z = Math.cos(angle) * radius - Math.sin(angle) * side * 2.7
        const kind = radius % 2 < 1 ? 'oak' : side > 0 ? 'pine' : 'willow'
        tryTree(x, z, kind)
      }
    }
  }
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2
    tryTree(Math.sin(angle) * 20.2, Math.cos(angle) * 20.2, i % 3 === 0 ? 'pine' : i % 3 === 1 ? 'willow' : 'oak')
  }

  const kinds = {
    oak: trees.filter((tree) => tree.kind === 'oak'),
    pine: trees.filter((tree) => tree.kind === 'pine'),
    willow: trees.filter((tree) => tree.kind === 'willow'),
  }
  const dummy = new Object3D()
  function plant(list, trunkGeo, trunkMaterial, canopyGeo, canopyMaterial, canopyLift, extra) {
    if (!list.length) return
    const trunks = new InstancedMesh(trunkGeo, trunkMaterial, list.length)
    const canopy = new InstancedMesh(canopyGeo, canopyMaterial, list.length)
    const extraMesh = extra ? new InstancedMesh(extra.geo, extra.material, list.length) : null
    list.forEach((tree, index) => {
      dummy.position.set(tree.x, 0.7 * tree.scale, tree.z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, tree.scale, 1)
      dummy.updateMatrix()
      trunks.setMatrixAt(index, dummy.matrix)
      dummy.position.set(tree.x, canopyLift * tree.scale, tree.z)
      dummy.scale.set(tree.scale, tree.scale * 0.9, tree.scale)
      dummy.updateMatrix()
      canopy.setMatrixAt(index, dummy.matrix)
      if (extraMesh) {
        dummy.position.set(tree.x + extra.dx, extra.y * tree.scale, tree.z + extra.dz)
        dummy.scale.setScalar(tree.scale * extra.s)
        dummy.updateMatrix()
        extraMesh.setMatrixAt(index, dummy.matrix)
      }
    })
    for (const mesh of [trunks, canopy, extraMesh]) {
      if (!mesh) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
      root.add(mesh)
    }
  }
  plant(kinds.oak, new CylinderGeometry(0.1, 0.16, 1.5, 6), trunkMat, new SphereGeometry(0.72, 7, 5), oakMat, 1.7, {
    geo: new SphereGeometry(0.48, 6, 5),
    material: oakMat,
    dx: 0.35,
    dz: -0.2,
    y: 2.15,
    s: 0.85,
  })
  plant(kinds.pine, new CylinderGeometry(0.08, 0.14, 1.7, 5), pineTrunk, new ConeGeometry(0.7, 1.15, 6), pineMat, 1.9, {
    geo: new ConeGeometry(0.48, 0.9, 6),
    material: pineMat,
    dx: 0,
    dz: 0,
    y: 2.55,
    s: 0.9,
  })
  plant(kinds.willow, new CylinderGeometry(0.09, 0.15, 1.8, 6), trunkMat, new SphereGeometry(0.62, 7, 5), willowMat, 2.15, {
    geo: new SphereGeometry(0.42, 6, 5),
    material: willowMat,
    dx: 0.4,
    dz: 0.15,
    y: 1.35,
    s: 0.95,
  })

  const wood = flat(0x6b5344, 0x3a2a22)
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.2
    const radius = 5.6
    const x = Math.sin(angle) * radius
    const z = Math.cos(angle) * radius
    root.add(makeBench(wood, x, z, Math.atan2(-x, -z)))
  }

  const lampMaterial = new MeshBasicMaterial({ color: palette.gold })
  const postMat = flat(0x2a1a38, 0x140c18)
  const lamps = []
  function tryLamp(x, z) {
    if (blocked(x, z, 1.1)) return
    lamps.push([x, z])
  }
  for (const deg of [45, 135, 225, 315]) {
    const angle = (deg * Math.PI) / 180
    tryLamp(Math.sin(angle) * 9.4, Math.cos(angle) * 9.4)
  }
  for (const spec of buildings) {
    const angle = Math.atan2(spec.x, spec.z)
    tryLamp(Math.sin(angle) * 13.5 + Math.cos(angle) * 1.6, Math.cos(angle) * 13.5 - Math.sin(angle) * 1.6)
    tryLamp(Math.sin(angle) * 21, Math.cos(angle) * 21)
  }
  const posts = new InstancedMesh(new CylinderGeometry(0.045, 0.07, 2.5, 6), postMat, Math.max(1, lamps.length))
  const heads = new InstancedMesh(new BoxGeometry(0.28, 0.34, 0.28), postMat, Math.max(1, lamps.length))
  const bulbs = new InstancedMesh(new SphereGeometry(0.12, 8, 6), lampMaterial, Math.max(1, lamps.length))
  const rings = new InstancedMesh(new CylinderGeometry(0.16, 0.16, 0.04, 8), gold, Math.max(1, lamps.length))
  const poolMaterial = new MeshBasicMaterial({
    color: palette.gold,
    map: softPoolTexture(),
    transparent: true,
    opacity: 0.02,
    depthWrite: false,
  })
  const pools = new InstancedMesh(new CircleGeometry(1.8, 16), poolMaterial, Math.max(1, lamps.length))
  lamps.forEach(([x, z], index) => {
    dummy.position.set(x, 1.25, z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    posts.setMatrixAt(index, dummy.matrix)
    dummy.position.set(x, 2.55, z)
    dummy.updateMatrix()
    heads.setMatrixAt(index, dummy.matrix)
    dummy.position.set(x, 2.55, z)
    dummy.updateMatrix()
    bulbs.setMatrixAt(index, dummy.matrix)
    dummy.position.set(x, 2.28, z)
    dummy.updateMatrix()
    rings.setMatrixAt(index, dummy.matrix)
    dummy.position.set(x, 0.05, z)
    dummy.rotation.set(-Math.PI / 2, 0, 0)
    dummy.updateMatrix()
    pools.setMatrixAt(index, dummy.matrix)
    dummy.rotation.set(0, 0, 0)
  })
  for (const mesh of [posts, heads, bulbs, rings, pools]) {
    mesh.count = lamps.length
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    root.add(mesh)
  }

  const stringMaterial = new MeshStandardMaterial({
    color: 0xffe2a8,
    emissive: 0xffe2a8,
    emissiveIntensity: 0.02,
    roughness: 0.4,
    transparent: true,
    opacity: 0.05,
    depthWrite: false,
  })
  const wireMaterial = new LineBasicMaterial({
    color: palette.gold,
    transparent: true,
    opacity: 0.12,
  })
  const bulbGeo = new SphereGeometry(0.055, 6, 5)
  const bulbSpots = []
  const wirePairs = [
    [45, 135],
    [135, 225],
    [225, 315],
    [315, 45],
    [45, 225],
    [135, 315],
  ]
  for (const [aDeg, bDeg] of wirePairs) {
    const a = (aDeg * Math.PI) / 180
    const b = (bDeg * Math.PI) / 180
    const x1 = Math.sin(a) * 9.4
    const z1 = Math.cos(a) * 9.4
    const x2 = Math.sin(b) * 9.4
    const z2 = Math.cos(b) * 9.4
    const count = 14
    const positions = []
    for (let i = 0; i <= count; i += 1) {
      const t = i / count
      const x = x1 + (x2 - x1) * t
      const z = z1 + (z2 - z1) * t
      const y = 3.15 - Math.sin(t * Math.PI) * 0.42
      positions.push(x, y, z)
      if (i > 0 && i < count) bulbSpots.push(x, y, z)
    }
    const wire = new Line(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3)), wireMaterial)
    root.add(wire)
  }
  const stringBulbs = new InstancedMesh(bulbGeo, stringMaterial, Math.max(1, bulbSpots.length / 3))
  for (let i = 0; i < bulbSpots.length; i += 3) {
    dummy.position.set(bulbSpots[i], bulbSpots[i + 1], bulbSpots[i + 2])
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    stringBulbs.setMatrixAt(i / 3, dummy.matrix)
  }
  stringBulbs.count = bulbSpots.length / 3
  stringBulbs.instanceMatrix.needsUpdate = true
  stringBulbs.computeBoundingSphere()
  root.add(stringBulbs)

  const hedgeMat = flat(0x3f6a4e, 0x1a3024)
  const hedges = new InstancedMesh(new BoxGeometry(0.85, 0.55, 0.38), hedgeMat, 80)
  let hedgeCount = 0
  for (const spec of buildings) {
    const angle = Math.atan2(spec.x, spec.z)
    const px = Math.cos(angle)
    const pz = -Math.sin(angle)
    for (let i = -2; i <= 2; i += 1) {
      if (hedgeCount >= 80) break
      const radius = Math.hypot(spec.x, spec.z) - 1.2
      const x = Math.sin(angle) * radius + px * i * 0.9
      const z = Math.cos(angle) * radius + pz * i * 0.9
      if (blocked(x, z, 0.4) || Math.hypot(x, z) < 10) continue
      dummy.position.set(x, 0.28, z)
      dummy.rotation.set(0, angle, 0)
      dummy.scale.set(1, 0.8 + (i % 2) * 0.25, 1)
      dummy.updateMatrix()
      hedges.setMatrixAt(hedgeCount, dummy.matrix)
      hedgeCount += 1
      if (hedgeCount >= 80) break
    }
  }
  hedges.count = hedgeCount
  hedges.instanceMatrix.needsUpdate = true
  hedges.computeBoundingSphere()
  root.add(hedges)

  const flowerColors = [flat(0xecc472, 0x6a5430), flat(0xf3effa, 0x6a6878), flat(0xc890e0, 0x4a3060), flat(0xe7a15a, 0x6a4020)]
  const flowerMesh = flowerColors.map((material) => new InstancedMesh(new SphereGeometry(0.12, 6, 5), material, 80))
  const flowerCounts = [0, 0, 0, 0]
  lamps.forEach(([x, z], index) => {
    const materialIndex = index % flowerColors.length
    for (let n = 0; n < 3; n += 1) {
      const fx = x + Math.cos(n * 2.1 + index) * 0.8
      const fz = z + Math.sin(n * 2.1 + index) * 0.8
      if (blocked(fx, fz, 0.6) || flowerCounts[materialIndex] >= 80) continue
      dummy.position.set(fx, 0.1, fz)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, 0.7, 1)
      dummy.updateMatrix()
      flowerMesh[materialIndex].setMatrixAt(flowerCounts[materialIndex], dummy.matrix)
      flowerCounts[materialIndex] += 1
    }
  })
  flowerMesh.forEach((mesh, index) => {
    mesh.count = flowerCounts[index]
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    root.add(mesh)
  })

  const picketMat = flat(0xe4d7c8, 0x6a6058)
  const pickets = new InstancedMesh(new BoxGeometry(0.08, 0.62, 0.08), picketMat, 70)
  let picketCount = 0
  const picketHomes = new Set(['library', 'greenhouse', 'clinic', 'record-shop'])
  for (const spec of buildings) {
    if (!picketHomes.has(spec.id)) continue
    const framePoint = facePoint(spec, -0.2, spec.w * 0.72)
    for (let i = 0; i < 8; i += 1) {
      const along = i * 0.32
      const px = framePoint.x + Math.cos(framePoint.rot) * along
      const pz = framePoint.z - Math.sin(framePoint.rot) * along
      if (blocked(px, pz, 0.3) || picketCount >= 70) continue
      dummy.position.set(px, 0.31, pz)
      dummy.rotation.set(0, framePoint.rot, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      pickets.setMatrixAt(picketCount, dummy.matrix)
      picketCount += 1
    }
  }
  pickets.count = picketCount
  pickets.instanceMatrix.needsUpdate = true
  pickets.computeBoundingSphere()
  root.add(pickets)

  const cafe = buildings.find((building) => building.id === 'cafe')
  const stageAt = facePoint(cafe, 2.15, 0)
  const stage = new Mesh(new BoxGeometry(2.4, 0.16, 1.6), flat(0x3a2456, 0x1a1028))
  stage.position.set(stageAt.x, 0.08, stageAt.z)
  stage.rotation.y = stageAt.rot
  const stageLip = new Mesh(new BoxGeometry(2.55, 0.05, 1.75), gold)
  stageLip.position.y = 0.1
  stage.add(stageLip)
  root.add(stage)

  const sesh = buildings.find((building) => building.id === 'sesh')
  const fireAt = facePoint(sesh, 4.4, 2.4)
  const fireMat = new MeshBasicMaterial({ color: 0xffb15a, transparent: true, opacity: 0.85 })
  const stoneRing = flat(0x6e6278, 0x2a2430)
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2
    const rock = new Mesh(new SphereGeometry(0.16, 6, 5), stoneRing)
    rock.position.set(fireAt.x + Math.cos(angle) * 0.55, 0.1, fireAt.z + Math.sin(angle) * 0.55)
    root.add(rock)
  }
  for (const angle of [0.4, 1.8]) {
    const log = new Mesh(new CylinderGeometry(0.07, 0.08, 0.7, 5), wood)
    log.rotation.z = Math.PI / 2
    log.rotation.y = angle
    log.position.set(fireAt.x, 0.12, fireAt.z)
    root.add(log)
  }
  for (const scale of [1, 0.7, 0.45]) {
    const flame = new Mesh(new ConeGeometry(0.16 * scale, 0.42 * scale, 6), fireMat)
    flame.position.set(fireAt.x, 0.28 + scale * 0.12, fireAt.z)
    flames.push(flame)
    root.add(flame)
  }
  const mic = new Mesh(new CylinderGeometry(0.02, 0.02, 1.15, 5), bright(0x222222))
  mic.position.set(fireAt.x + 0.7, 0.58, fireAt.z + 0.15)
  const micHead = new Mesh(new SphereGeometry(0.06, 8, 6), gold)
  micHead.position.set(fireAt.x + 0.7, 1.18, fireAt.z + 0.15)
  root.add(mic, micHead)
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + 0.4
    const stump = new Mesh(new CylinderGeometry(0.22, 0.26, 0.32, 6), wood)
    stump.position.set(fireAt.x + Math.cos(angle) * 1.35, 0.16, fireAt.z + Math.sin(angle) * 1.35)
    root.add(stump)
  }
  obstacles.push({
    minX: fireAt.x - 0.45,
    maxX: fireAt.x + 0.45,
    minZ: fireAt.z - 0.45,
    maxZ: fireAt.z + 0.45,
    h: 0.8,
  })

  const starPositions = new Float32Array(280 * 3)
  for (let i = 0; i < 280; i += 1) {
    const theta = rand() * Math.PI * 2
    const lift = 0.2 + rand() * 0.8
    const radius = 52 + rand() * 24
    const ring = Math.sqrt(Math.max(0.05, 1 - lift * lift)) * radius
    starPositions[i * 3] = Math.cos(theta) * ring
    starPositions[i * 3 + 1] = 14 + lift * 46
    starPositions[i * 3 + 2] = Math.sin(theta) * ring
  }
  const starGeo = new BufferGeometry()
  starGeo.setAttribute('position', new Float32BufferAttribute(starPositions, 3))
  const stars = new PointsMaterial({
    color: palette.pearl,
    size: 0.7,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    sizeAttenuation: true,
  })
  stars.fog = false
  const starField = new Points(starGeo, stars)
  root.add(starField)

  const sun = new Mesh(new SphereGeometry(1.35, 20, 14), new MeshBasicMaterial({ color: palette.moon, fog: false }))
  const moon = new Mesh(new SphereGeometry(1.15, 20, 14), new MeshBasicMaterial({ color: 0xf6e7c2, fog: false }))
  const haloMaterial = new MeshBasicMaterial({
    color: 0xf6e7c2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  })
  const halo = new Mesh(new SphereGeometry(2.6, 16, 12), haloMaterial)
  moon.add(halo)
  root.add(sun, moon)

  const glowList = Object.values(glows)
  const lane = buildLanternLane({ root, flats, glows: glowList, obstacles, blocked })
  // Everything solid casts and catches the sun's shadow; flat ground bits only catch it.
  root.traverse((child) => {
    if (!child.isMesh || child.material?.transparent) return
    child.receiveShadow = true
    const flatShape = child.geometry?.type && /Plane|Ring|Circle/.test(child.geometry.type)
    if (!flatShape && child.geometry?.type !== 'BufferGeometry') child.castShadow = true
  })

  scene.add(root)
  const ambient = new AmbientLight(0x8a74aa, 0.7)
  const hemi = new HemisphereLight(0xe4d8f4, 0x2a1838, 0.8)
  const sunLight = new DirectionalLight(0xfff1cc, 1.2)
  sunLight.position.set(-8, 18, 10)
  sunLight.castShadow = true
  const small = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  sunLight.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048)
  sunLight.shadow.camera.left = -26
  sunLight.shadow.camera.right = 26
  sunLight.shadow.camera.top = 26
  sunLight.shadow.camera.bottom = -26
  sunLight.shadow.camera.near = 1
  sunLight.shadow.camera.far = 120
  sunLight.shadow.bias = -0.0006
  sunLight.shadow.normalBias = 0.04
  sunLight.shadow.radius = 3
  scene.add(sunLight.target)
  const lampLights = [
    new PointLight(palette.gold, 1.1, 18, 2),
    new PointLight(palette.gold, 0.9, 16, 2),
    new PointLight(palette.grove, 0.7, 14, 2),
    new PointLight(0xffb15a, 0.4, 8, 2),
  ]
  lampLights[0].position.set(0, 3.2, 0)
  lampLights[1].position.set(0, 3.4, 16)
  lampLights[2].position.set(-16, 3.2, 2)
  lampLights[3].position.set(fireAt.x, 1.2, fireAt.z)
  scene.add(ambient, hemi, sunLight, ...lampLights)

  // Shared state cycle.js writes each frame (lampsOn, night) for the lane's lanterns.
  const env = { lampsOn: 0, night: 0 }
  let flicker = 0
  function animate(dt) {
    lane.animate(dt, env)
    flicker += dt
    const pulse = 1 + Math.sin(flicker * 10) * 0.12
    flames.forEach((flame, index) => {
      flame.scale.y = pulse + Math.sin(flicker * 7 + index) * 0.05
    })
  }

  return {
    obstacles,
    flats,
    glows: glowList,
    skyDome,
    env,
    shadowMapType: PCFSoftShadowMap,
    lampMaterial,
    stars,
    sun,
    moon,
    sunLight,
    ambient,
    hemi,
    lampLights,
    sky,
    fog: scene.fog,
    stringMaterial,
    wireMaterial,
    poolMaterial,
    haloMaterial,
    fireMaterial: fireMat,
    fireLight: lampLights[3],
    animate,
  }
}
