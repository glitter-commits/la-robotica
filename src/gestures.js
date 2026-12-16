import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three'

const materials = new Map()

function painted(color, basic = false) {
  const key = `${basic ? 'b' : 's'}:${color}`
  const cached = materials.get(key)
  if (cached) return cached
  const material = basic
    ? new MeshBasicMaterial({ color })
    : new MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05 })
  materials.set(key, material)
  return material
}

function add(group, mesh) {
  group.add(mesh)
  return mesh
}

function hammer() {
  const group = new Group()
  add(group, new Mesh(new CylinderGeometry(0.03, 0.03, 0.42, 5), painted(0x6b4a32)))
  const head = new Mesh(new BoxGeometry(0.18, 0.08, 0.08), painted(0xecc472))
  head.position.y = 0.2
  group.add(head)
  group.position.set(0.34, 1.2, 0.12)
  return group
}

function screen() {
  const group = new Group()
  const panel = new Mesh(new BoxGeometry(0.28, 0.2, 0.04), painted(0x241433))
  const glow = new Mesh(new BoxGeometry(0.2, 0.12, 0.02), painted(0xecc472, true))
  glow.position.z = 0.03
  group.add(panel, glow)
  group.position.set(0.16, 1.25, 0.28)
  return group
}

function fileBox() {
  const group = new Group()
  group.add(new Mesh(new BoxGeometry(0.22, 0.16, 0.18), painted(0xf3effa)))
  group.position.set(0.28, 0.7, 0.2)
  return group
}

function mug() {
  const group = new Group()
  group.add(new Mesh(new CylinderGeometry(0.07, 0.06, 0.12, 8), painted(0x9fd4ea)))
  group.position.set(0.26, 0.85, 0.18)
  return group
}

function telescope() {
  const group = new Group()
  const tube = new Mesh(new CylinderGeometry(0.05, 0.07, 0.46, 6), painted(0xecc472))
  tube.rotation.z = Math.PI / 2.6
  group.add(tube)
  group.position.set(0.2, 1.35, 0.16)
  return group
}

function folder() {
  const group = new Group()
  group.add(new Mesh(new BoxGeometry(0.2, 0.04, 0.26), painted(0xf2c4d0)))
  group.position.set(0.22, 1.05, 0.2)
  group.rotation.x = -0.6
  return group
}

function cane() {
  const group = new Group()
  group.add(new Mesh(new CylinderGeometry(0.025, 0.025, 0.7, 5), painted(0xd7d2cc)))
  group.position.set(0.28, 0.7, 0.1)
  return group
}

function sprig() {
  const group = new Group()
  const stem = new Mesh(new CylinderGeometry(0.02, 0.02, 0.28, 5), painted(0x6a8f62))
  const leaf = new Mesh(new SphereGeometry(0.1, 6, 5), painted(0x8fb56a))
  leaf.position.y = 0.18
  group.add(stem, leaf)
  group.position.set(0.26, 1.05, 0.16)
  return group
}

function mic() {
  const group = new Group()
  const stand = new Mesh(new CylinderGeometry(0.02, 0.02, 0.55, 5), painted(0x222222))
  const head = new Mesh(new SphereGeometry(0.06, 8, 6), painted(0xecc472))
  head.position.y = 0.3
  group.add(stand, head)
  group.position.set(0.22, 0.9, 0.2)
  return group
}

function coin() {
  const group = new Group()
  const disc = new Mesh(new CylinderGeometry(0.1, 0.1, 0.03, 10), painted(0xecc472))
  disc.rotation.x = Math.PI / 2
  group.add(disc)
  group.position.set(0.24, 1.15, 0.18)
  return group
}

function speaker() {
  const group = new Group()
  group.add(new Mesh(new BoxGeometry(0.18, 0.26, 0.14), painted(0x2c2c30)))
  const cone = new Mesh(new CylinderGeometry(0.05, 0.05, 0.02, 8), painted(0xecc472))
  cone.rotation.x = Math.PI / 2
  cone.position.z = 0.08
  group.add(cone)
  group.position.set(0.28, 0.85, 0.16)
  return group
}

function slate() {
  const group = new Group()
  group.add(new Mesh(new BoxGeometry(0.22, 0.16, 0.03), painted(0x241433)))
  group.position.set(0.2, 1.2, 0.22)
  return group
}

function book() {
  const group = new Group()
  group.add(new Mesh(new BoxGeometry(0.2, 0.04, 0.26), painted(0x6e8f6a)))
  group.position.set(0.18, 1.05, 0.22)
  group.rotation.x = -0.8
  return group
}

function note() {
  const group = new Group()
  group.add(new Mesh(new SphereGeometry(0.07, 8, 6), painted(0xecc472, true)))
  group.position.set(0.3, 1.35, 0.1)
  return group
}

function disc() {
  const group = new Group()
  const record = new Mesh(new CylinderGeometry(0.14, 0.14, 0.02, 12), painted(0x1a1a1a))
  record.rotation.x = Math.PI / 2
  const label = new Mesh(new CylinderGeometry(0.04, 0.04, 0.03, 8), painted(0xc45c4a))
  label.rotation.x = Math.PI / 2
  group.add(record, label)
  group.position.set(0.28, 1.1, 0.16)
  return group
}

function crystal() {
  const group = new Group()
  const gem = new Mesh(new CylinderGeometry(0.02, 0.08, 0.22, 5), painted(0xc890e0, true))
  group.add(gem)
  group.position.set(0.24, 1.2, 0.16)
  return group
}

function ring() {
  const group = new Group()
  group.add(new Mesh(new TorusGeometry(0.1, 0.025, 6, 12), painted(0xecc472)))
  group.position.set(0.22, 1.35, 0.12)
  return group
}

const makers = {
  hammer,
  screen,
  file: fileBox,
  mug,
  telescope,
  folder,
  cane,
  sprig,
  mic,
  coin,
  speaker,
  slate,
  book,
  note,
  disc,
  crystal,
  ring,
}

export function createGestureProp(name) {
  const make = makers[name]
  if (!make) return null
  return make()
}

const ticks = {
  hammer(prop, time, working) {
    prop.rotation.z = working ? Math.sin(time * 6) * 0.7 : 0.3
  },
  screen(prop, time, working) {
    prop.rotation.y = Math.sin(time * (working ? 1.4 : 0.4)) * 0.3
  },
  file(prop, time, working) {
    prop.position.y = 0.7 + (working ? Math.sin(time * 2.2) * 0.12 : 0)
  },
  mug(prop, time) {
    prop.rotation.z = Math.sin(time * 1.5) * 0.08
  },
  telescope(prop, time, working) {
    prop.rotation.x = working ? Math.sin(time * 0.8) * 0.25 : -0.2
  },
  folder(prop, time, working) {
    prop.rotation.z = working ? Math.sin(time * 2) * 0.2 : 0
  },
  cane(prop, time, working) {
    prop.rotation.z = working ? 0.15 + Math.sin(time * 1.6) * 0.12 : 0.2
  },
  sprig(prop, time) {
    prop.rotation.z = Math.sin(time * 1.8) * 0.15
  },
  mic(prop, time, working) {
    prop.position.y = 0.9 + (working ? Math.abs(Math.sin(time * 3)) * 0.08 : 0)
  },
  coin(prop, time) {
    prop.rotation.y = time * 1.6
  },
  speaker(prop, time, working) {
    const pulse = working ? 1 + Math.sin(time * 8) * 0.06 : 1
    prop.scale.setScalar(pulse)
  },
  slate(prop, time, working) {
    prop.rotation.y = working ? Math.sin(time * 1.2) * 0.4 : 0.2
  },
  book(prop, time, working) {
    prop.rotation.z = working ? Math.sin(time * 1.5) * 0.15 : 0
  },
  note(prop, time) {
    prop.position.y = 1.35 + Math.sin(time * 2.4) * 0.08
  },
  disc(prop, time) {
    prop.rotation.z = time * 1.4
  },
  crystal(prop, time) {
    prop.rotation.y = time * 0.8
    prop.position.y = 1.2 + Math.sin(time * 2) * 0.05
  },
  ring(prop, time) {
    prop.rotation.y = time * 1.1
    prop.rotation.x = Math.sin(time * 0.7) * 0.4
  },
}

export function tickGesture(name, prop, time, working) {
  if (!prop) return
  const tick = ticks[name]
  if (!tick) return
  tick(prop, time, working)
}
