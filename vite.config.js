import { defineConfig } from 'vite'
import slimModels from './scripts/vite-slim-models.mjs'

export default defineConfig({
  base: './',
  plugins: [slimModels()],
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // Three.js changes far less often than the town code, so it gets its own long-cached file.
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three'
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
})
