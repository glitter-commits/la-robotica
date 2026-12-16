import {
  ACESFilmicToneMapping,
  CircleGeometry,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three'
import { createFollowCamera } from './follow-camera.js'
import { createInput } from './input.js'
import { makeLabel } from './labels.js'
import { createPlayer } from './player.js'
import {
  PLAYER_ID,
  createPlaceholder,
  loadResidentModel,
  npcPlacements,
  relaxHorizontalArms,
} from './residents.js'
import { createTown } from './town.js'

const app = document.querySelector('#app')
const status = document.querySelector('#status')
const clipLabel = document.querySelector('#clip')

const renderer = new WebGLRenderer({ antialias: true })
renderer.outputColorSpace = SRGBColorSpace
renderer.toneMapping = ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
app.appendChild(renderer.domElement)

const camera = new PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 80)
const scene = new Scene()
const { obstacles } = createTown(scene)
const player = createPlayer(scene)
const follow = createFollowCamera(camera)
const input = createInput()
input.attachTouch(
  document.querySelector('#stick'),
  document.querySelector('#knob'),
  document.querySelector('#btn-run'),
  document.querySelector('#btn-wave'),
)

const circles = []
const view = {
  ruby: false,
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
}
window.__larobotica = view

function addGroundDisc(parent) {
  const disc = new Mesh(
    new CircleGeometry(0.42, 20),
    new MeshBasicMaterial({
      color: 0x07040c,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  )
  disc.rotation.x = -Math.PI / 2
  disc.position.y = 0.02
  parent.add(disc)
}

async function spawnNpc(placement) {
  const gltf = await loadResidentModel(placement.id)
  const anchor = gltf ? gltf.scene : createPlaceholder(placement.name)
  anchor.position.set(placement.position[0], placement.position[1], placement.position[2])
  anchor.rotation.y = placement.facing
  if (gltf && gltf.animations.length === 0) relaxHorizontalArms(anchor)
  addGroundDisc(anchor)
  if (gltf) {
    const label = makeLabel(placement.name, 1.7)
    label.position.y = 2.2
    anchor.add(label)
  }
  scene.add(anchor)
  circles.push({
    x: placement.position[0],
    z: placement.position[2],
    radius: 0.55,
  })
  return Boolean(gltf)
}

async function boot() {
  const nova = await loadResidentModel(PLAYER_ID)
  const npcLoaded = await Promise.all(npcPlacements.map((placement) => spawnNpc(placement)))
  view.ruby = npcLoaded.every(Boolean)
  view.clips = nova ? nova.animations.map((clip) => clip.name) : []

  if (nova) {
    player.setModel(nova.scene, nova.animations)
    status.textContent = view.ruby ? 'Ruby da Cherry is in the plaza.' : 'Walking the plaza.'
  } else {
    player.setModel(createPlaceholder('Nova Kandy', 1.65), [])
    status.textContent = 'Nova’s model did not load. A placeholder is standing in.'
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

let last = performance.now()

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  player.update(dt, input.snapshot(), follow.yaw, obstacles, circles)
  follow.update(dt, player.group.position, player.yaw, obstacles)
  clipLabel.textContent = player.clipName
  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)
boot()
