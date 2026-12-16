import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Fog,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  SphereGeometry,
  Float32BufferAttribute,
  AmbientLight,
  DirectionalLight,
} from 'three'
import { palette } from './palette.js'

const BUILDINGS = [
  { name: 'Music complex', x: -6.6, z: 5.6, w: 4.6, d: 3.2, h: 2.55, kind: 'house' },
  { name: 'Town hall', x: 5.4, z: 7.2, w: 4.8, d: 3.5, h: 3.25, kind: 'hall' },
  { name: 'Workshop', x: -0.4, z: 11.6, w: 5.4, d: 3.3, h: 2.7, kind: 'house' },
  { name: 'Greenhouse', x: 6.5, z: 12.1, w: 3.8, d: 2.9, h: 2.15, kind: 'glass' },
  { name: 'Internet cafe', x: -7.1, z: 12.2, w: 3.5, d: 2.9, h: 2.4, kind: 'house' },
]

function solid(color) {
  return new MeshBasicMaterial({ color })
}

function outlinedBox(w, h, d, material) {
  const group = new Group()
  const mesh = new Mesh(new BoxGeometry(w, h, d), material)
  const edges = new LineSegments(
    new EdgesGeometry(mesh.geometry),
    new LineBasicMaterial({ color: palette.gold }),
  )
  edges.scale.setScalar(1.004)
  group.add(mesh, edges)
  return group
}

function addWindow(parent, x, y, z, rotationY, color) {
  const pane = new Mesh(
    new PlaneGeometry(0.42, 0.58),
    new MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.85,
      roughness: 0.35,
    }),
  )
  pane.position.set(x, y, z)
  pane.rotation.y = rotationY
  parent.add(pane)
}

function addBuilding(parent, obstacles, spec) {
  const group = new Group()
  const wallColor = spec.kind === 'glass' ? palette.glass : palette.wall
  const body = outlinedBox(spec.w, spec.h, spec.d, solid(wallColor))
  body.position.y = spec.h / 2

  const roof = outlinedBox(spec.w + 0.28, 0.16, spec.d + 0.28, solid(palette.roof))
  roof.position.y = spec.h + 0.08

  group.add(body, roof)

  const windowColor = spec.kind === 'glass' ? palette.grove : palette.ember
  const y = spec.h * 0.58
  const front = spec.d / 2 + 0.02
  const side = spec.w / 2 + 0.02
  addWindow(group, -0.7, y, front, 0, windowColor)
  addWindow(group, 0.7, y, front, 0, windowColor)
  addWindow(group, -0.7, y, -front, Math.PI, windowColor)
  addWindow(group, 0.7, y, -front, Math.PI, windowColor)
  addWindow(group, side, y, 0, Math.PI / 2, windowColor)
  addWindow(group, -side, y, 0, -Math.PI / 2, windowColor)

  group.position.set(spec.x, 0, spec.z)
  parent.add(group)
  obstacles.push({
    minX: spec.x - spec.w / 2,
    maxX: spec.x + spec.w / 2,
    minZ: spec.z - spec.d / 2,
    maxZ: spec.z + spec.d / 2,
    h: spec.h + 0.16,
  })
}

function addPath(parent, w, d, x, z) {
  const path = new Mesh(new BoxGeometry(w, 0.04, d), solid(palette.path))
  path.position.set(x, 0.02, z)
  parent.add(path)
}

function addLantern(parent, x, z) {
  const group = new Group()
  const post = new Mesh(new CylinderGeometry(0.035, 0.05, 1.25, 6), solid(palette.wall))
  post.position.y = 0.62
  const glow = new Mesh(
    new SphereGeometry(0.11, 12, 8),
    new MeshBasicMaterial({ color: palette.gold }),
  )
  glow.position.y = 1.32
  const light = new PointLight(palette.gold, 2.4, 7, 2)
  light.position.y = 1.32
  group.add(post, glow, light)
  group.position.set(x, 0, z)
  parent.add(group)
}

function addStars(parent) {
  const count = 90
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 34
    positions[i * 3 + 1] = 5.4 + Math.random() * 2.8
    positions[i * 3 + 2] = -2 + Math.random() * 22
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  const stars = new Points(
    geometry,
    new PointsMaterial({
      color: palette.pearl,
      size: 0.11,
      sizeAttenuation: true,
    }),
  )
  stars.material.fog = false
  parent.add(stars)
}

export function createTown(scene) {
  scene.background = new Color(palette.sky)
  scene.fog = new Fog(palette.sky, 16, 42)

  const root = new Group()
  const obstacles = []

  const ground = new Mesh(new PlaneGeometry(48, 48), solid(palette.ground))
  ground.rotation.x = -Math.PI / 2
  root.add(ground)

  const plaza = new Mesh(new CircleGeometry(3.1, 40), solid(0x3a284c))
  plaza.rotation.x = -Math.PI / 2
  plaza.position.y = 0.015
  root.add(plaza)

  addPath(root, 2.4, 14, 0, 5.2)
  addPath(root, 14, 2.1, 0, 5.5)

  for (const spec of BUILDINGS) addBuilding(root, obstacles, spec)

  addLantern(root, -2.2, 1.4)
  addLantern(root, 2.3, 2.6)
  addLantern(root, -2.4, 8.4)
  addLantern(root, 2.5, 8.6)

  const moon = new Mesh(
    new SphereGeometry(1.7, 24, 16),
    new MeshBasicMaterial({ color: palette.moon, fog: false }),
  )
  moon.position.set(0.6, 5.15, 15.5)
  root.add(moon)
  addStars(root)

  scene.add(root)
  scene.add(new AmbientLight(0x8a74aa, 0.85))
  scene.add(new HemisphereLight(0xe4d8f4, 0x3a2848, 1.05))
  const moonLight = new DirectionalLight(0xfff1cc, 1.7)
  moonLight.position.set(-3, 11, -10)
  scene.add(moonLight)

  return { root, obstacles }
}
