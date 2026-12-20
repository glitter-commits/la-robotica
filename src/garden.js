import { Box3, Group } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { buildings, faceFrame, facePoint } from './places.js'

// CozyHarvest garden beside Adore's Greenhouse. The meshes live in models/garden/
// and load only after Nova Kandy, so they never hold up the town.
// Crops only ever grow: there is no withering, no watering chore and no penalty.
const urls = import.meta.glob('../models/garden/**/*.glb', {
  import: 'default',
  query: '?url',
  eager: true,
})

import townLayout from './data/town-layout.json' with { type: 'json' }
const CROPS = townLayout.gardenCrops
const loader = new GLTFLoader()
// The build slims these GLBs with meshopt (scripts/vite-slim-models.mjs).
loader.setMeshoptDecoder(MeshoptDecoder)
const cache = new Map()

function urlFor(folder, name) {
  return urls[`../models/garden/${folder}/${name}.glb`]
}

function load(folder, name) {
  const key = `${folder}/${name}`
  if (!cache.has(key)) {
    const url = urlFor(folder, name)
    cache.set(
      key,
      url
        ? loader.loadAsync(url).then((gltf) => {
            gltf.scene.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true
                child.receiveShadow = true
              }
            })
            return gltf.scene
          })
        : Promise.reject(new Error(`Missing garden model ${key}`)),
    )
  }
  return cache.get(key).then((scene) => scene.clone(true))
}

// Each crop is a stage between 2 and 5 that moves forward one step a day and starts again
// after harvest, so the beds always look tended.
export function cropStage(index, date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000)
  return ((day + index) % 4) + 2
}

function rememberBox(obstacles, object) {
  object.updateWorldMatrix(true, true)
  const bounds = new Box3().setFromObject(object)
  if (bounds.isEmpty()) return
  obstacles.push({
    minX: bounds.min.x,
    maxX: bounds.max.x,
    minZ: bounds.min.z,
    maxZ: bounds.max.z,
    h: Math.max(0.4, bounds.max.y),
  })
}

async function place(group, folder, name, x, z, rot = 0) {
  try {
    const object = await load(folder, name)
    object.position.set(x, 0, z)
    object.rotation.y = rot
    group.add(object)
    return object
  } catch (error) {
    console.warn('Could not load garden piece', name, error)
    return null
  }
}

export async function plantGarden(scene, obstacles) {
  const greenhouse = buildings.find((building) => building.id === 'greenhouse')
  if (!greenhouse) return null
  // Local frame: +x runs along the greenhouse front, +z points out towards the plaza.
  // The picket fence and Adore's vanity sit on the +x side, so the garden takes the -x side.
  const anchor = facePoint(greenhouse, 1.2, -greenhouse.w * 0.62)
  const group = new Group()
  group.name = 'cozyharvest-garden'
  group.position.set(anchor.x, 0, anchor.z)
  group.rotation.y = faceFrame(greenhouse).rot
  scene.add(group)

  const jobs = []
  CROPS.forEach((crop, index) => {
    const x = -(index % 3) * 1.15
    const z = Math.floor(index / 3) * 1.25
    jobs.push(
      place(group, 'props', 'SM_Prop_SoilPlot', x, z).then((plot) => {
        if (plot) rememberBox(obstacles, plot)
      }),
    )
    const stage = String(cropStage(index)).padStart(2, '0')
    jobs.push(
      place(group, 'crops', `SM_Crop_${crop}_Stage${stage}`, x, z).then((plant) => {
        if (plant) plant.position.y = 0.09
      }),
    )
  })

  const props = [
    ['SM_Prop_WateringCan', 0.75, 0.2, 0.6],
    ['SM_Prop_Bucket', 0.75, 0.75, 0],
    ['SM_Prop_Crate', -3.1, -0.1, 0.3],
    ['SM_Prop_Barrel', -3.1, 0.75, 0],
    ['SM_Prop_Scarecrow', -1.15, -0.95, 0],
    ['SM_Prop_Sign', 0.8, 1.55, -0.5],
  ]
  for (const [name, x, z, rot] of props) {
    jobs.push(
      place(group, 'props', name, x, z, rot).then((object) => {
        if (object && name !== 'SM_Prop_WateringCan' && name !== 'SM_Prop_Bucket') rememberBox(obstacles, object)
      }),
    )
  }

  await Promise.all(jobs)
  return group
}
