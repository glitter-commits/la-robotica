import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

// Stock Three.js GLTFLoader. Staged GLBs are plain GLB 2.0 with WebP and
// KHR_mesh_quantization. The production build may also meshopt-slim them, so the
// decoder stays on. Each URL loads once and later visits reuse the same scene graph clone.
const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)

const cache = new Map()

export function loadGltf(url) {
  if (!url) return Promise.reject(new Error('Missing model URL'))
  const hit = cache.get(url)
  if (hit) return hit
  const pending = loader.loadAsync(url).catch((error) => {
    cache.delete(url)
    throw error
  })
  cache.set(url, pending)
  return pending
}

export function cloneScene(gltf) {
  return gltf.scene.clone(true)
}
