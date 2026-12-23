import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  Group,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import interiors from './data/web-interiors.json' with { type: 'json' }
import { houseOf } from './homes.js'
import { housePlot } from './lane-layout.js'
import { cloneScene, loadGltf } from './model-loader.js'

const interiorUrls = import.meta.glob('../models/interiors/*.glb', { import: 'default', query: '?url' })
const propUrls = import.meta.glob(
  ['../models/props/tiny-living-pack.glb', '../models/props/homestuff-1.glb', '../models/props/cookie-pack.glb'],
  { import: 'default', query: '?url' },
)

const ROOM_BY_ID = interiors.rooms

export function roomFor(residentId) {
  return ROOM_BY_ID[residentId] ?? null
}

export function roomsCatalog() {
  return ROOM_BY_ID
}

function urlFor(table, folder, id) {
  const key = `../models/${folder}/${id}.glb`
  const entry = table[key]
  return typeof entry === 'function' ? entry() : Promise.resolve(entry)
}

function fitToSize(object, size) {
  const box = new Box3().setFromObject(object)
  const dims = box.getSize(new Vector3())
  const span = Math.max(dims.x, dims.y, dims.z)
  const scale = span > 0 ? size / span : 1
  object.scale.multiplyScalar(scale)
  object.updateWorldMatrix(true, true)
  const fitted = new Box3().setFromObject(object)
  const centre = fitted.getCenter(new Vector3())
  object.position.x -= centre.x
  object.position.z -= centre.z
  object.position.y -= fitted.min.y
}

function shadows(object) {
  object.traverse((child) => {
    if (!child.isMesh) return
    child.castShadow = true
    child.receiveShadow = true
  })
}

function hideHelpers(object) {
  const hidden = []
  object.traverse((child) => {
    if (!child.isMesh) return
    const name = `${child.name} ${child.parent?.name ?? ''}`
    if (/sphere|backdrop|sky|hdri|environment/i.test(name)) hidden.push(child)
  })
  for (const child of hidden) child.removeFromParent()
}

async function loadFitted(urlPromise, size) {
  const url = await urlPromise
  const gltf = await loadGltf(url)
  const model = cloneScene(gltf)
  hideHelpers(model)
  shadows(model)
  const holder = new Group()
  holder.add(model)
  fitToSize(holder, size)
  return holder
}

async function dressRoom(root, roomSize) {
  const furniture = interiors.dressing?.furniture ?? []
  const food = interiors.dressing?.food ?? []
  const jobs = []
  furniture.forEach((id, index) => {
    jobs.push(
      loadFitted(urlFor(propUrls, 'props', id), roomSize * (id === 'homestuff-1' ? 0.16 : 0.2)).then((piece) => {
        piece.position.set(index === 0 ? -roomSize * 0.18 : roomSize * 0.2, 0.01, roomSize * 0.12)
        root.add(piece)
      }),
    )
  })
  food.forEach((id) => {
    jobs.push(
      loadFitted(urlFor(propUrls, 'props', id), roomSize * 0.16).then((piece) => {
        piece.position.set(0, 0.02, roomSize * 0.08)
        root.add(piece)
      }),
    )
  })
  await Promise.all(jobs.map((job) => job.catch((error) => console.warn('Could not dress the room', error))))
}

function makeRenderer(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  return renderer
}

function makeScene() {
  const scene = new Scene()
  scene.background = new Color(0x150c1f)
  scene.add(new AmbientLight(0xf3e6c8, 0.72))
  const sun = new DirectionalLight(0xffe6b0, 1.15)
  sun.position.set(4.2, 8.4, 3.1)
  sun.castShadow = true
  scene.add(sun)
  const fill = new DirectionalLight(0xc9a8ff, 0.35)
  fill.position.set(-5, 3, -4)
  scene.add(fill)
  return scene
}

function frameCamera(camera, object, aspect, view = 'inside') {
  const box = new Box3().setFromObject(object)
  const size = box.getSize(new Vector3())
  const centre = box.getCenter(new Vector3())
  const span = Math.max(size.x, size.z, size.y * 0.8, 2)
  camera.aspect = aspect
  camera.near = 0.05
  camera.far = 80
  if (view === 'iso') {
    camera.fov = 42
    camera.position.set(centre.x + span * 0.72, centre.y + span * 0.48, centre.z + span * 0.86)
    camera.lookAt(centre.x, centre.y + size.y * 0.18, centre.z)
    camera.updateProjectionMatrix()
    return { centre, span, eye: camera.position.y, view }
  }
  const eye = Math.max(1.15, box.min.y + size.y * 0.42)
  camera.fov = 50
  camera.position.set(centre.x + size.x * 0.18, eye, centre.z + size.z * 0.22)
  camera.lookAt(centre.x - size.x * 0.08, box.min.y + size.y * 0.28, centre.z - size.z * 0.1)
  camera.updateProjectionMatrix()
  return { centre, span, eye, view }
}

export function createInteriorPreview(canvas) {
  if (!canvas) return { show: async () => {}, clear() {}, resize() {} }
  let renderer = null
  try {
    renderer = makeRenderer(canvas)
  } catch (error) {
    console.warn('Could not start the room preview', error)
    return { show: async () => false, clear() {}, resize() {} }
  }
  const scene = makeScene()
  const camera = new PerspectiveCamera(42, 1, 0.05, 80)
  let token = 0
  let frame = 0
  let yaw = 0.7
  let orbit = null

  function resize() {
    const width = canvas.clientWidth || 280
    const height = canvas.clientHeight || 160
    renderer.setSize(width, height, false)
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()
  }

  function tick() {
    frame = requestAnimationFrame(tick)
    if (orbit) {
      yaw += 0.004
      const radius = orbit.view === 'iso' ? orbit.span * 0.95 : orbit.span * 0.22
      camera.position.x = orbit.centre.x + Math.cos(yaw) * radius
      camera.position.z = orbit.centre.z + Math.sin(yaw) * radius
      camera.position.y = orbit.view === 'iso' ? orbit.centre.y + orbit.span * 0.48 : orbit.eye
      camera.lookAt(orbit.centre.x, orbit.centre.y, orbit.centre.z)
    }
    renderer.render(scene, camera)
  }

  function clear() {
    token += 1
    orbit = null
    while (scene.children.length > 3) scene.remove(scene.children[scene.children.length - 1])
  }

  async function show(residentId) {
    const room = roomFor(residentId)
    clear()
    if (!room) return false
    const mine = token
    canvas.dataset.state = 'loading'
    try {
      const holder = await loadFitted(urlFor(interiorUrls, 'interiors', room.glb), room.size ?? 8)
      if (mine !== token) return false
      scene.add(holder)
      await dressRoom(scene, room.size ?? 8)
      if (mine !== token) return false
      resize()
      orbit = frameCamera(camera, holder, camera.aspect, room.view)
      canvas.dataset.state = 'ready'
      canvas.dataset.room = room.glb
      if (!frame) tick()
      return true
    } catch (error) {
      console.warn('Could not preview the room', error)
      canvas.dataset.state = 'error'
      return false
    }
  }

  resize()
  return {
    show,
    clear,
    resize,
    dispose() {
      cancelAnimationFrame(frame)
      frame = 0
      renderer.dispose()
    },
  }
}

export function createInteriorVisit({ overlay, canvas, title, close, status }) {
  const renderer = makeRenderer(canvas)
  const scene = makeScene()
  const camera = new PerspectiveCamera(46, 1, 0.05, 90)
  let open = false
  let token = 0
  let frame = 0
  let orbit = null
  let yaw = 0.85
  let dragging = false
  let lastX = 0
  let current = null

  function resize() {
    const width = overlay.clientWidth || window.innerWidth
    const height = overlay.clientHeight || window.innerHeight
    renderer.setSize(width, height, false)
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()
  }

  function tick() {
    if (!open) return
    frame = requestAnimationFrame(tick)
    if (orbit && !dragging) {
      yaw += 0.0024
      const radius = orbit.view === 'iso' ? orbit.span * 0.92 : orbit.span * 0.2
      camera.position.x = orbit.centre.x + Math.cos(yaw) * radius
      camera.position.z = orbit.centre.z + Math.sin(yaw) * radius
      camera.position.y = orbit.view === 'iso' ? orbit.centre.y + orbit.span * 0.46 : orbit.eye
      camera.lookAt(orbit.centre.x, orbit.centre.y, orbit.centre.z)
    }
    renderer.render(scene, camera)
  }

  function setOpen(show) {
    open = show
    overlay.hidden = !show
    document.body.classList.toggle('is-inside', show)
    if (show) {
      resize()
      if (!frame) tick()
    } else {
      cancelAnimationFrame(frame)
      frame = 0
      current = null
    }
  }

  async function enter(residentId) {
    const room = roomFor(residentId)
    if (!room) return false
    const mine = ++token
    current = { id: residentId, ...room, ready: false }
    title.textContent = room.name
    status.textContent = 'Opening the room…'
    setOpen(true)
    while (scene.children.length > 3) scene.remove(scene.children[scene.children.length - 1])
    try {
      const holder = await loadFitted(urlFor(interiorUrls, 'interiors', room.glb), room.size ?? 8)
      if (mine !== token) return false
      scene.add(holder)
      await dressRoom(scene, room.size ?? 8)
      if (mine !== token) return false
      resize()
      orbit = frameCamera(camera, holder, camera.aspect, room.view)
      current.ready = true
      current.glb = room.glb
      status.textContent = 'Drag to look around · Esc to step outside'
      overlay.dataset.room = room.glb
      overlay.dataset.state = 'ready'
      return true
    } catch (error) {
      console.warn('Could not open the room', error)
      status.textContent = 'This room could not load. Step outside and try again.'
      overlay.dataset.state = 'error'
      return false
    }
  }

  function leave() {
    token += 1
    setOpen(false)
    overlay.dataset.state = 'closed'
  }

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true
    lastX = event.clientX
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging || !orbit) return
    yaw += (event.clientX - lastX) * 0.008
    lastX = event.clientX
    const radius = orbit.view === 'iso' ? orbit.span * 0.92 : orbit.span * 0.2
    camera.position.x = orbit.centre.x + Math.cos(yaw) * radius
    camera.position.z = orbit.centre.z + Math.sin(yaw) * radius
    camera.position.y = orbit.view === 'iso' ? orbit.centre.y + orbit.span * 0.46 : orbit.eye
    camera.lookAt(orbit.centre.x, orbit.centre.y, orbit.centre.z)
  })
  const stopDrag = () => {
    dragging = false
  }
  canvas.addEventListener('pointerup', stopDrag)
  canvas.addEventListener('pointercancel', stopDrag)
  close.addEventListener('click', leave)
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) leave()
  })
  window.addEventListener('resize', () => {
    if (open) resize()
  })

  return {
    enter,
    leave,
    isOpen: () => open,
    current: () => current,
    nearestHouse(player) {
      let best = null
      let bestDistance = 4.2
      for (const [id, room] of Object.entries(ROOM_BY_ID)) {
        const house = houseOf(id)
        if (!house) continue
        const plot = housePlot(house)
        const distance = Math.hypot(player.x - plot.x, player.z - plot.z)
        if (distance < bestDistance) {
          best = { id, house, room, distance, plot }
          bestDistance = distance
        }
      }
      return best
    },
  }
}
