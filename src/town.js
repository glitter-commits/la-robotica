import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  EdgesGeometry,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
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
import { benches, buildings, lamps, trees } from './places.js'
import { palette } from './palette.js'

const goldLine = new LineBasicMaterial({ color: palette.gold })

function colorsFor(kind) {
  if (kind === 'glass') return { wall: palette.glass, roof: 0x9a78b4, night: 0x3a2858, glow: 'grove' }
  if (kind === 'den') return { wall: 0x2a1844, roof: 0x3a2460, night: 0x140c22, glow: 'grove' }
  if (kind === 'shrine') return { wall: 0x4a2848, roof: 0xc4a15a, night: 0x241420, glow: 'gold' }
  if (kind === 'nook') return { wall: 0x3c2a56, roof: 0x5c4078, night: 0x1c1228, glow: 'gold' }
  if (kind === 'tower') return { wall: 0x3a3058, roof: 0xd9d3ea, night: 0x161222, glow: 'gold' }
  return { wall: palette.wall, roof: palette.roof, night: 0x1a1024, glow: 'ember' }
}

function outlinedBox(w, h, d, material) {
  const group = new Group()
  const mesh = new Mesh(new BoxGeometry(w, h, d), material)
  const edges = new LineSegments(new EdgesGeometry(mesh.geometry), goldLine)
  edges.scale.setScalar(1.004)
  group.add(mesh, edges)
  return group
}

export function createTown(scene) {
  const sky = new Color(palette.sky)
  scene.background = sky
  scene.fog = new Fog(palette.sky, 18, 46)

  const root = new Group()
  const obstacles = []
  const flats = []
  const glows = {
    ember: new MeshStandardMaterial({
      color: 0x4a3020,
      emissive: 0xffc27a,
      emissiveIntensity: 0.2,
      roughness: 0.45,
    }),
    grove: new MeshStandardMaterial({
      color: 0x3a2850,
      emissive: 0xe4c4ff,
      emissiveIntensity: 0.2,
      roughness: 0.45,
    }),
    gold: new MeshStandardMaterial({
      color: 0x4a3a22,
      emissive: 0xffe2a8,
      emissiveIntensity: 0.2,
      roughness: 0.4,
    }),
  }

  function flat(color, night) {
    const material = new MeshBasicMaterial({ color })
    flats.push({
      material,
      day: new Color(color),
      night: new Color(night),
    })
    return material
  }

  const ground = new Mesh(new PlaneGeometry(52, 52), flat(palette.ground, 0x100818))
  ground.rotation.x = -Math.PI / 2
  root.add(ground)

  const plaza = new Mesh(new CircleGeometry(3.5, 40), flat(0x3a284c, 0x1a1028))
  plaza.rotation.x = -Math.PI / 2
  plaza.position.y = 0.02
  root.add(plaza)

  const ring = new Mesh(new RingGeometry(6.5, 8.1, 48), flat(palette.path, 0x241428))
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.025
  root.add(ring)

  const spokeMat = flat(palette.path, 0x241428)
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.85, 2.35, -0.7]) {
    const length = 8.6
    const mid = 7.2
    const spoke = new Mesh(new BoxGeometry(1.5, 0.04, length), spokeMat)
    spoke.position.set(Math.sin(angle) * mid, 0.03, Math.cos(angle) * mid)
    spoke.rotation.y = angle
    root.add(spoke)
  }

  function addWindow(parent, x, y, z, rotationY, glow) {
    const pane = new Mesh(new PlaneGeometry(0.62, 0.86), glows[glow])
    pane.position.set(x, y, z)
    pane.rotation.y = rotationY
    parent.add(pane)
  }

  for (const spec of buildings) {
    const colors = colorsFor(spec.kind)
    const group = new Group()
    const body = outlinedBox(spec.w, spec.h, spec.d, flat(colors.wall, colors.night))
    body.position.y = spec.h / 2
    const roof = outlinedBox(spec.w + 0.22, 0.14, spec.d + 0.22, flat(colors.roof, colors.night))
    roof.position.y = spec.h + 0.08
    group.add(body, roof)

    const y = Math.max(0.7, spec.h * 0.58)
    const front = spec.d / 2 + 0.03
    const side = spec.w / 2 + 0.03
    addWindow(group, 0, y, front, 0, colors.glow)
    addWindow(group, 0, y, -front, Math.PI, colors.glow)
    addWindow(group, side, y, 0, Math.PI / 2, colors.glow)
    addWindow(group, -side, y, 0, -Math.PI / 2, colors.glow)

    if (spec.kind === 'tower') {
      const dome = new Mesh(new SphereGeometry(spec.w * 0.36, 12, 8), flat(0xd9d3ea, 0x6a6080))
      dome.position.y = spec.h + 0.32
      group.add(dome)
    }
    if (spec.kind === 'clinic') {
      const crossMat = new MeshBasicMaterial({ color: 0xf3effa })
      const upright = new Mesh(new BoxGeometry(0.12, 0.46, 0.08), crossMat)
      const arm = new Mesh(new BoxGeometry(0.36, 0.12, 0.08), crossMat)
      upright.position.y = spec.h + 0.42
      arm.position.y = spec.h + 0.46
      group.add(upright, arm)
    }
    if (spec.kind === 'shrine') {
      const coin = new Mesh(new TorusGeometry(0.32, 0.05, 6, 14), new MeshBasicMaterial({ color: palette.gold }))
      coin.rotation.x = Math.PI / 2
      coin.position.y = spec.h + 0.42
      group.add(coin)
    }
    if (spec.kind === 'den') {
      const gemMat = new MeshBasicMaterial({ color: palette.grove })
      for (const sideX of [-0.7, 0.7]) {
        const gem = new Mesh(new CylinderGeometry(0.04, 0.1, 0.28, 5), gemMat)
        gem.position.set(sideX, 0.2, spec.d / 2 + 0.35)
        group.add(gem)
      }
    }

    group.position.set(spec.x, 0, spec.z)
    root.add(group)
    obstacles.push({
      minX: spec.x - spec.w / 2,
      maxX: spec.x + spec.w / 2,
      minZ: spec.z - spec.d / 2,
      maxZ: spec.z + spec.d / 2,
      h: spec.h + 0.2,
    })
  }

  const stage = new Mesh(new BoxGeometry(2.2, 0.1, 1.5), flat(0x3a2456, 0x1a1028))
  stage.position.set(-11.35, 0.05, 4.7)
  const stageEdge = new LineSegments(new EdgesGeometry(stage.geometry), goldLine)
  stage.add(stageEdge)
  root.add(stage)

  const trunkMat = flat(0xe4d7c8, 0x8a7d72)
  const leafMat = flat(0x8d9a86, 0x3e4a40)
  const trunks = new InstancedMesh(new CylinderGeometry(0.07, 0.11, 1.3, 5), trunkMat, trees.length)
  const leaves = new InstancedMesh(new SphereGeometry(0.55, 7, 5), leafMat, trees.length)
  const dummy = new Object3D()
  trees.forEach(([x, z], index) => {
    const height = 0.9 + (index % 3) * 0.12
    dummy.position.set(x, 0.65 * height, z)
    dummy.scale.set(1, height, 1)
    dummy.rotation.set(0, 0, 0)
    dummy.updateMatrix()
    trunks.setMatrixAt(index, dummy.matrix)
    dummy.position.set(x, 1.45 * height, z)
    dummy.scale.set(1, 0.85, 1)
    dummy.updateMatrix()
    leaves.setMatrixAt(index, dummy.matrix)
  })
  trunks.instanceMatrix.needsUpdate = true
  leaves.instanceMatrix.needsUpdate = true
  trunks.computeBoundingSphere()
  leaves.computeBoundingSphere()
  root.add(trunks, leaves)

  for (const bench of benches) {
    const group = new Group()
    const wood = flat(0x6b5344, 0x3a2a22)
    const seat = new Mesh(new BoxGeometry(1.1, 0.08, 0.34), wood)
    seat.position.y = 0.42
    const legGeo = new BoxGeometry(0.08, 0.42, 0.28)
    const legL = new Mesh(legGeo, wood)
    legL.position.set(-0.42, 0.21, 0)
    const legR = new Mesh(legGeo, wood)
    legR.position.set(0.42, 0.21, 0)
    const back = new Mesh(new BoxGeometry(1.1, 0.26, 0.06), wood)
    back.position.set(0, 0.68, -0.14)
    group.add(seat, legL, legR, back)
    group.position.set(bench.x, 0, bench.z)
    group.rotation.y = bench.yaw
    root.add(group)
  }

  const lampMaterial = new MeshBasicMaterial({ color: palette.gold })
  const postMat = flat(0x2a1a38, 0x140c18)
  for (const [x, z] of lamps) {
    const post = new Mesh(new CylinderGeometry(0.035, 0.05, 1.35, 6), postMat)
    post.position.set(x, 0.68, z)
    const glow = new Mesh(new SphereGeometry(0.16, 10, 8), lampMaterial)
    glow.position.set(x, 1.42, z)
    root.add(post, glow)
  }

  const starPositions = new Float32Array(80 * 3)
  for (let i = 0; i < 80; i += 1) {
    starPositions[i * 3] = (Math.random() - 0.5) * 40
    starPositions[i * 3 + 1] = 6 + Math.random() * 8
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 40
  }
  const starGeo = new BufferGeometry()
  starGeo.setAttribute('position', new Float32BufferAttribute(starPositions, 3))
  const stars = new PointsMaterial({
    color: palette.pearl,
    size: 0.12,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    sizeAttenuation: true,
  })
  stars.fog = false
  const starField = new Points(starGeo, stars)
  root.add(starField)

  const sun = new Mesh(new SphereGeometry(1.15, 20, 14), new MeshBasicMaterial({ color: palette.moon, fog: false }))
  const moon = new Mesh(new SphereGeometry(1.05, 20, 14), new MeshBasicMaterial({ color: 0xf6e7c2, fog: false }))
  root.add(sun, moon)

  scene.add(root)
  const ambient = new AmbientLight(0x8a74aa, 0.7)
  const hemi = new HemisphereLight(0xe4d8f4, 0x2a1838, 0.8)
  const sunLight = new DirectionalLight(0xfff1cc, 1.2)
  sunLight.position.set(-4, 12, 6)
  scene.add(ambient, hemi, sunLight)

  const lampLights = [
    new PointLight(palette.gold, 1.2, 16, 2),
    new PointLight(palette.gold, 1.2, 14, 2),
    new PointLight(palette.grove, 0.8, 12, 2),
  ]
  lampLights[0].position.set(0, 2.4, 0)
  lampLights[1].position.set(0, 2.3, 8)
  lampLights[2].position.set(-8, 2.2, 1)
  scene.add(...lampLights)

  return {
    obstacles,
    flats,
    glows: Object.values(glows),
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
  }
}
