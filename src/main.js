import {
  ACESFilmicToneMapping,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createCycle } from './cycle.js'
import { createPost } from './post.js'
import { dressTown } from './decor.js'
import { dressHangouts } from './hangout-props.js'
import { createInteriorVisit } from './interiors.js'
import { applyLook, dressKaykit } from './kaykit.js'
import { createFollowCamera } from './follow-camera.js'
import { houseOf, maybeNeighbourMove } from './homes.js'
import { createHomesPanel } from './homes-panel.js'
import { createFeedPanel } from './feed-panel.js'
import { createLounge } from './lounge.js'
import { mountLounge } from './lounge-ui.js'
import { createKittensTable } from './exploding-kittens-ui.js'
import { createCameraGlide } from './hud/camera-glide.js'
import { bindFocusChip, createWorldHooks, fillIcons } from './hud/index.js'
import { createLoadingScreen } from './hud/loading.js'
import { bindSpeechLift } from './hud/speech-lift.js'
import { toast } from './hud/toast.js'
import { plantGarden } from './garden.js'
import { createInput } from './input.js'
import { createLiveliness } from './liveliness.js'
import { createMinimap } from './minimap.js'
import { createStoryPlayer, paintFavour, paintFavourReply, paintHearts, paintPortrait } from './bond-hud.js'
import { createBondSession } from './bond-session.js'
import { greetingFor } from './life.js'
import { createNpc } from './npc.js'
import { createPlayer } from './player.js'
import lines from './lines.json'
import { PLAYER_ID, TALK_RADIUS, createPlaceholder, loadResidentModel, residents } from './residents.js'
import { routinesFor } from './schedule.js'
import { housePlot } from './lane-layout.js'
import { createTown } from './town.js'

const app = document.querySelector('#app')
const status = document.querySelector('#status')
const clipLabel = document.querySelector('#clip')
const clockText = document.querySelector('#clock-text')
const clockIcon = document.querySelector('#clock-icon')
const speechPortrait = document.querySelector('#speech-portrait')
const speechMonogram = document.querySelector('#speech-monogram')
const speech = document.querySelector('#speech')
const speechKicker = document.querySelector('#speech-kicker')
const speechWho = document.querySelector('#speech-who')
const speechHearts = document.querySelector('#speech-hearts')
const speechLine = document.querySelector('#speech-line')
const favourBox = document.querySelector('#favour')
const mapCaption = document.querySelector('#map-caption')
const talkButton = document.querySelector('#btn-wave')

// Status line notes (toasts in hud/toast.js now carry Homes and Feed news).
let noteTimer = 0
fillIcons()
const loading = createLoadingScreen()
// Homes and Feed reach the 3D town (camera glide, clock, who is doing what) through these hooks.
const world = createWorldHooks()
createHomesPanel({
  toggle: document.querySelector('#homes-toggle'),
  panel: document.querySelector('#homes-panel'),
  residents,
  world,
})

const feedPanel = createFeedPanel({
  toggle: document.querySelector('#feed-toggle'),
  panel: document.querySelector('#feed-panel'),
  residents,
  world,
})

const lounge = createLounge(residents)
const cards = createKittensTable({
  lounge,
  toggle: document.querySelector('#kittens-toggle'),
})

mountLounge(lounge, cards)

let interiors = {
  enter: async () => false,
  leave() {},
  isOpen: () => false,
  current: () => null,
  nearestHouse: () => null,
}
world.enterRoom = (id) => interiors.enter(id)
const enterChip = document.querySelector('#enter-chip')
const enterLabel = document.querySelector('#enter-label')
const enterButton = document.querySelector('#enter-room')

// Progress for the loading screen (hud/loading.js listens for this).
function reportLoad(done, total, label) {
  window.dispatchEvent(new CustomEvent('larobotica:load-progress', { detail: { done, total, label } }))
}

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(gl)
  } catch {
    return false
  }
}

if (!webglAvailable()) {
  status.textContent = 'This browser cannot show the town. Turn WebGL on, or try Chrome, Firefox, or Safari.'
  loading.fail(status.textContent)
} else {
  mountTown()
}

function mountTown() {
const renderer = new WebGLRenderer({ antialias: true })
renderer.outputColorSpace = SRGBColorSpace
renderer.toneMapping = ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
app.appendChild(renderer.domElement)

const camera = new PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 220)
const scene = new Scene()
const town = createTown(scene)
const post = createPost(renderer, scene, camera)
const cycle = createCycle({ ...town, renderer, camera, post })
let decor = null
const player = createPlayer(scene)
applyLook(player)
interiors = createInteriorVisit({
  overlay: document.querySelector('#interior-visit'),
  canvas: document.querySelector('#interior-canvas'),
  title: document.querySelector('#interior-title'),
  close: document.querySelector('#interior-close'),
  status: document.querySelector('#interior-status'),
})
enterButton?.addEventListener('click', () => {
  const nearHome = interiors.nearestHouse(player.group.position)
  if (nearHome) void interiors.enter(nearHome.id)
})
const follow = createFollowCamera(camera)
const glide = createCameraGlide(camera)
bindFocusChip(glide, world)
bindSpeechLift()
let lastCycle = null
world.now = () => lastCycle
world.activity = (id) => npcs.find((npc) => npc.resident.id === id)?.activity ?? null
world.release = () => glide.release()
world.focus = (id, name) => {
  if (id === PLAYER_ID) return glide.focus(() => player.group.position, name)
  const npc = npcs.find((item) => item.resident.id === id)
  return npc ? glide.focus(() => ({ x: npc.x, z: npc.z }), name) : false
}
// Glide to a Loop house itself (Homes drawer), framed from the road in front.
world.focusHouse = (house, name) => {
  const plot = housePlot(house)
  const front = { x: Math.sin(plot.rot), z: Math.cos(plot.rot) }
  return glide.focus(() => plot, name, { distance: 12, lookY: 1.4, lift: 4.6, side: front })
}
const input = createInput()
input.attachTouch(
  document.querySelector('#stick'),
  document.querySelector('#knob'),
  document.querySelector('#btn-run'),
  talkButton,
)

const focusRing = new Mesh(
  new RingGeometry(0.48, 0.6, 24),
  new MeshBasicMaterial({ color: 0xecc472, side: DoubleSide }),
)
focusRing.rotation.x = -Math.PI / 2
focusRing.position.y = 0.04
focusRing.visible = false
scene.add(focusRing)

const npcs = []
const missing = []
const minimap = createMinimap(document.querySelector('#map'), residents)
let speechTimer = 0
const lively = createLiveliness({ scene, camera, player, npcs })
let speechId = null
let speechIndex = 0

const bonds = createBondSession()
const nameOf = (id) => residents.find((resident) => resident.id === id)?.name ?? 'A neighbour'
const storyPlayer = createStoryPlayer({
  card: document.querySelector('#story'),
  title: document.querySelector('#story-title'),
  place: document.querySelector('#story-place'),
  portrait: document.querySelector('#story-portrait'),
  monogram: document.querySelector('#story-monogram'),
  who: document.querySelector('#story-who'),
  line: document.querySelector('#story-line'),
  next: document.querySelector('#story-next'),
}, {
  scene: bonds.scene,
  nameOf,
  onDone() {
    bonds.finishStory()
  },
})

function openStory() {
  speech.hidden = true
  speechTimer = 0
  storyPlayer.show()
}

const view = {
  ruby: false,
  nyx: false,
  count: 0,
  clips: [],
  get clip() {
    return player.clipName
  },
  get x() {
    return player.group.position.x
  },
  get z() {
    return player.group.position.z
  },
  get yaw() {
    return player.yaw
  },
  setCycle(t) {
    const info = cycle.setTime(t)
    bonds.watchHour(info.hour)
    return info
  },
  moveTo(x, z) {
    player.group.position.set(x, 0, z)
  },
  face(yaw) {
    player.face(yaw)
  },
  lookFrom(px, py, pz, lx, ly, lz) {
    cameraHold = { px, py, pz, lx, ly, lz }
  },
  releaseCamera() {
    cameraHold = null
  },
  enterRoom(id) {
    return interiors.enter(id)
  },
  leaveRoom() {
    interiors.leave()
  },
  roomState() {
    return interiors.current()
  },
  talkTo(id) {
    const npc = npcs.find((item) => item.resident.id === id)
    if (npc) showSpeech(npc)
    return Boolean(npc)
  },
  heartsOf(id) {
    return bonds.state.hearts[id] || 0
  },
  storyState() {
    return bonds.state.story
  },
  townDay() {
    return bonds.state.townDay
  },
  people() {
    return npcs.map((npc) => ({
      id: npc.resident.id,
      name: npc.resident.name,
      x: npc.x,
      z: npc.z,
      activity: npc.activity,
      inside: npc.inside,
    }))
  },
  get missing() {
    return missing.slice()
  },
}
let cameraHold = null
window.__larobotica = view

function nearestNpc() {
  let best = null
  let bestDistance = TALK_RADIUS
  for (const npc of npcs) {
    if (npc.inside) continue
    const distance = Math.hypot(npc.x - player.group.position.x, npc.z - player.group.position.z)
    if (distance < bestDistance) {
      best = npc
      bestDistance = distance
    }
  }
  return best
}

// The first chat with someone in each part of the day opens with their greeting.
const greeted = new Set()
let currentBlock = 'morning'

function showSpeech(npc) {
  if (storyPlayer.isOpen()) return
  const id = npc.resident.id
  const set = lines[id] ?? []
  const result = bonds.greet(id)
  npc.wave({ x: player.group.position.x, z: player.group.position.z })
  lively.talk(npc)
  if (result.gained && !result.storyReady) toast({ text: `${npc.resident.name} kept a heart for you.`, tone: 'ok' })
  if (result.greeted === 2 && result.story === 'idle') {
    toast({ text: 'One more hello, and the lane has a story for you.', icon: 'feed' })
  }
  if (result.storyReady) {
    openStory()
    return
  }
  const greetKey = `${id}:${currentBlock}`
  const greeting = greeted.has(greetKey) ? null : greetingFor(id, currentBlock)
  if (!greeted.has(greetKey)) greeted.add(greetKey)
  let line = result.memory?.text ?? greeting ?? null
  if (!line) {
    if (!set.length) return
    speechIndex = speechId === id ? (speechIndex + 1) % set.length : 0
    line = set[speechIndex]
  } else if (!result.memory) {
    speechIndex = -1
  }
  speechId = id
  speechKicker.hidden = !result.memory
  speechKicker.textContent = result.memory?.source === 'callback' ? 'Remembers' : 'Remembers you'
  speechWho.textContent = npc.resident.name
  speechLine.textContent = line
  paintPortrait(speechPortrait, speechMonogram, id, npc.resident.name)
  paintHearts(speechHearts, result.hearts)
  paintFavour(favourBox, result.favour, (favour, index) => {
    const answered = bonds.answer(favour.id, index)
    paintFavourReply(favourBox, answered.reply)
    paintHearts(speechHearts, answered.hearts)
    speechTimer = 8
  })
  speech.hidden = false
  speechTimer = result.favour ? 18 : 6.5
}

// Tap (or click) a resident to hear one of their lines, from any distance.
const TAP_SLOP = 8
const TAP_RADIUS = 48
const tapPoint = new Vector3()
let tapStart = null
renderer.domElement.addEventListener('pointerdown', (event) => {
  tapStart = { x: event.clientX, y: event.clientY, t: performance.now() }
})
renderer.domElement.addEventListener('pointerup', (event) => {
  const start = tapStart
  tapStart = null
  if (!start || performance.now() - start.t > 400) return
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) return
  const rect = renderer.domElement.getBoundingClientRect()
  let best = null
  let bestDistance = TAP_RADIUS
  for (const npc of npcs) {
    if (npc.inside) continue
    tapPoint.set(npc.x, 1, npc.z).project(camera)
    if (tapPoint.z > 1) continue
    const sx = rect.left + ((tapPoint.x + 1) / 2) * rect.width
    const sy = rect.top + ((1 - tapPoint.y) / 2) * rect.height
    const distance = Math.hypot(sx - event.clientX, sy - event.clientY)
    if (distance < bestDistance) {
      best = npc
      bestDistance = distance
    }
  }
  if (best) showSpeech(best)
})

function yieldFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

async function loadOne(id) {
  try {
    return await loadResidentModel(id)
  } catch (error) {
    console.warn(`Could not load resident ${id}`, error)
    return null
  }
}

async function loadBodies() {
  const total = npcs.length + 1
  let done = 0
  reportLoad(done, total, 'Waking Nova Kandy')
  try {
    const nova = await loadOne(PLAYER_ID)
    view.clips = nova ? nova.animations.map((clip) => clip.name) : []
    if (nova) player.setModel(nova.scene, nova.animations)
  } catch (error) {
    console.warn('Could not load Nova Kandy', error)
  }
  done += 1
  reportLoad(done, total, 'Nova Kandy is ready')

  // Adore's CozyHarvest garden loads after Nova and alongside the residents.
  void plantGarden(scene, town.obstacles).catch((error) => console.warn('Could not plant the garden', error))
  // KayKit props are a few hundred KB, so they dress the town with the garden
  // instead of waiting behind the resident downloads.
  void dressKaykit(scene, town.obstacles).catch((error) => console.warn('Could not place KayKit props', error))
  // Nearest neighbours first, three downloads at a time, so the people around Nova
  // swap from stand-ins to their real bodies within a few seconds.
  const queue = npcs.slice().sort((a, b) =>
    Math.hypot(a.x - player.group.position.x, a.z - player.group.position.z) -
    Math.hypot(b.x - player.group.position.x, b.z - player.group.position.z))
  await Promise.all([0, 1, 2].map(async () => {
    while (queue.length) await loadResident(queue.shift())
  }))

  // Ruby's Sketchfab set pieces (star dome, crystals, well, cottage and more, about 16 MB) load
  // once the residents are in. Started together, they took most of a phone's bandwidth and
  // held the neighbours back as stand-ins for longer.
  void dressTown(scene, town.obstacles)
    .then((dressed) => {
      decor = dressed
      view.decor = dressed.root.children.map((child) => child.name)
      view.decorSpans = dressed.root.children.map((child) => ({ name: child.name, ...child.userData.span }))
    })
    .catch((error) => console.warn('Could not dress the town', error))
  void dressHangouts(scene)
    .then((root) => {
      view.hangouts = root.children.map((child) => child.name)
    })
    .catch((error) => console.warn('Could not place hangout props', error))

  async function loadResident(npc) {
    await yieldFrame()
    const loaded = await loadOne(npc.resident.id)
    done += 1
    reportLoad(done, total, `${npc.resident.name} is here`)
    if (!loaded) {
      missing.push(npc.resident.id)
      return
    }
    try {
      if (!npc.adoptModel(loaded)) missing.push(npc.resident.id)
      else if (npc.resident.id === 'ruby-da-cherry') view.ruby = true
      else if (npc.resident.id === 'nyx') view.nyx = true
    } catch (error) {
      console.warn(`Could not show resident ${npc.resident.id}`, error)
      missing.push(npc.resident.id)
    }
  }
}

function boot() {
  const standIn = createPlaceholder({
    name: 'Nova Kandy',
    color: 0xc890e0,
    gesture: 'note',
  })
  player.setModel(standIn.group, [])
  for (const resident of residents) {
    npcs.push(createNpc(scene, resident, null))
  }
  view.count = npcs.length
  status.textContent = 'The plaza is open.'
  loading.ready()
  if (bonds.state.story === 'ready') openStory()
  void loadBodies()
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
  post.setSize(window.innerWidth, window.innerHeight)
})

let last = performance.now()

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const control = input.snapshot()
  if (interiors.isOpen()) {
    post.render()
    requestAnimationFrame(frame)
    return
  }
  // Walking takes the camera back from Homes/Feed inspect shots.
  if (glide.active && (Math.abs(control.x) > 0.1 || Math.abs(control.z) > 0.1)) glide.release()
  const near = nearestNpc()
  if (control.wavePressed && near) showSpeech(near)
  const cycleInfo = cycle.update(dt)
  bonds.watchHour(cycleInfo.hour)
  currentBlock = cycleInfo.block
  lastCycle = cycleInfo
  feedPanel.tick(cycleInfo)
  player.update(
    dt,
    control,
    follow.yaw,
    town.obstacles,
    npcs.map((npc) => npc.circle),
  )
  const routines = routinesFor(cycleInfo.block, cycleInfo.hour)
  const awake = npcs.filter((npc) => !npc.inside)
  for (const npc of npcs) {
    npc.update(dt, town.obstacles, {
      x: player.group.position.x,
      z: player.group.position.z,
      radius: 0.45,
    }, routines[npc.resident.id], awake)
  }
  lively.update(dt, { near, block: cycleInfo.block, dark: cycleInfo.block === 'night' })
  if (town.animate) town.animate(dt)
  decor?.update(dt, cycleInfo)
  lively.beforeCamera(Boolean(cameraHold))
  if (cameraHold) {
    camera.position.set(cameraHold.px, cameraHold.py, cameraHold.pz)
    camera.lookAt(cameraHold.lx, cameraHold.ly, cameraHold.lz)
  } else {
    follow.update(dt, player.group.position, player.yaw, town.obstacles)
    lively.afterCamera(dt, town.obstacles)
    glide.apply(dt, player.group.position, town.obstacles)
  }

  if (noteTimer > 0) noteTimer -= dt
  if (near && noteTimer <= 0) {
    const house = houseOf(near.resident.id)
    status.textContent = [near.resident.name, house && `House ${house}`, near.activity || near.resident.job]
      .filter(Boolean)
      .join(' · ')
  }
  const nearHome = interiors.nearestHouse(player.group.position)
  if (enterChip) {
    enterChip.hidden = !nearHome
    if (nearHome && enterLabel) enterLabel.textContent = nearHome.room.name
  }
  if (near) {
    focusRing.visible = true
    focusRing.position.x = near.x
    focusRing.position.z = near.z
    talkButton.textContent = 'Talk'
    mapCaption.textContent = near.resident.workplace
  } else {
    if (speechTimer <= 0 && noteTimer <= 0) status.textContent = nearHome ? `${nearHome.room.name} · I to look inside` : 'The plaza is open.'
    focusRing.visible = false
    talkButton.textContent = 'Wave'
    mapCaption.textContent = 'Town'
  }

  if (speechTimer > 0) {
    speechTimer -= dt
    if (speechTimer <= 0) speech.hidden = true
  }

  const nightBlock = cycleInfo.block === 'evening' || cycleInfo.block === 'night'
  clockIcon.src = nightBlock ? '/ui/icon-moon.png' : '/ui/icon-sun.png'
  clockIcon.alt = nightBlock ? 'Moon' : 'Sun'
  clockText.textContent = `${cycleInfo.clock} · ${cycleInfo.block}`
  clipLabel.textContent = player.clipName
  minimap.draw(player.group.position.x, player.group.position.z, player.yaw, near?.resident.id ?? null)
  post.render()
  requestAnimationFrame(frame)
}

window.addEventListener('keydown', (event) => {
  if (event.repeat || interiors.isOpen()) return
  if (event.key.toLowerCase() !== 'i') return
  const nearHome = interiors.nearestHouse(player.group.position)
  if (nearHome) void interiors.enter(nearHome.id)
})

requestAnimationFrame(frame)
boot()
const neighbourNews = maybeNeighbourMove()
if (neighbourNews) setTimeout(() => toast({ text: neighbourNews, icon: 'home' }), 4000)
}
