// Build-time model slimming (20/12/2026). The GLB files in models/ stay exactly as they are,
// so Unreal and every other tool keep reading the originals. Only the copies Vite writes to
// dist/ are slimmed: geometry gets meshopt compression and PNG/JPEG textures become WebP at
// the same resolution (quality 90). Models that are already meshopt (models/decor) are left alone.
// Results are cached by content hash in node_modules/.cache/slim-models so rebuilds stay fast.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const CACHE_DIR = path.resolve('node_modules/.cache/slim-models')
const PIPELINE_VERSION = 'v1-meshopt-webp90'

async function loadTools() {
  const { NodeIO } = await import('@gltf-transform/core')
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions')
  const { dedup, meshopt, textureCompress } = await import('@gltf-transform/functions')
  const { MeshoptEncoder, MeshoptDecoder } = await import('meshoptimizer')
  await MeshoptEncoder.ready
  await MeshoptDecoder.ready
  let sharp = null
  try {
    sharp = (await import('sharp')).default
  } catch (error) {
    console.warn('[slim-models] sharp unavailable, textures stay as they are:', error.message)
  }
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
  return { io, dedup, meshopt, textureCompress, MeshoptEncoder, sharp }
}

function alreadySlim(buffer) {
  // The JSON chunk sits right after the 20-byte GLB + chunk header.
  const jsonLength = buffer.readUInt32LE(12)
  const json = buffer.toString('utf8', 20, 20 + jsonLength)
  return json.includes('EXT_meshopt_compression')
}

export default function slimModels({ enabled = true } = {}) {
  let tools = null
  return {
    name: 'larobotica-slim-models',
    apply: 'build',
    async generateBundle(_options, bundle) {
      if (!enabled || process.env.SLIM_MODELS === '0') return
      const assets = Object.values(bundle).filter((item) => item.type === 'asset' && item.fileName.endsWith('.glb'))
      if (!assets.length) return
      fs.mkdirSync(CACHE_DIR, { recursive: true })
      let before = 0
      let after = 0
      for (const asset of assets) {
        const input = Buffer.from(asset.source)
        before += input.length
        if (alreadySlim(input)) {
          after += input.length
          continue
        }
        const key = createHash('sha256').update(PIPELINE_VERSION).update(input).digest('hex')
        const cached = path.join(CACHE_DIR, `${key}.glb`)
        let output = null
        if (fs.existsSync(cached)) {
          output = fs.readFileSync(cached)
        } else {
          try {
            tools ??= await loadTools()
            const document = await tools.io.readBinary(new Uint8Array(input))
            const steps = [tools.dedup()]
            if (tools.sharp) steps.push(tools.textureCompress({ encoder: tools.sharp, targetFormat: 'webp', quality: 90 }))
            steps.push(tools.meshopt({ encoder: tools.MeshoptEncoder, level: 'medium' }))
            await document.transform(...steps)
            output = Buffer.from(await tools.io.writeBinary(document))
            fs.writeFileSync(cached, output)
          } catch (error) {
            console.warn(`[slim-models] kept original ${asset.fileName}:`, error.message)
            output = input
          }
        }
        // Never ship a bigger file than the original.
        if (output.length >= input.length) output = input
        asset.source = new Uint8Array(output)
        after += output.length
      }
      const mb = (n) => (n / 1048576).toFixed(1)
      console.log(`[slim-models] ${assets.length} GLBs: ${mb(before)} MB -> ${mb(after)} MB`)
    },
  }
}
