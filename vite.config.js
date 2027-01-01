import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import serviceWorkerPlugin from './scripts/serviceWorkerPlugin.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), serviceWorkerPlugin()],
  build: {
    // the 3D library (three.js) is about 900 kB on its own, but it only downloads when 3D is first opened
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // the app's own code and its big libraries load as separate files: the browser fetches them in
        // parallel and keeps each cached until that library itself changes (an edit to the app no longer
        // re-downloads Konva or Supabase)
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('/konva/') || id.includes('react-konva')) return 'konva'
          if (id.includes('@supabase')) return 'supabase'
          if (/node_modules\/(react|react-dom|scheduler|zustand)\//.test(id)) return 'react'
          return undefined
        },
      },
    },
  },
  test: {
    // most test files are pure-logic (store, geometry math) and don't need a DOM, so the default
    // stays 'node' for speed — component test files opt into jsdom individually with a
    // `// @vitest-environment jsdom` docblock at the top instead of paying jsdom's cost everywhere
    environment: 'node',
    setupFiles: ['./src/test/setup.js'],
    // the side panel and 3D tests draw a whole screen in jsdom: on a busy machine (or CI) they can pass the default 5 seconds
    testTimeout: 20000,
  },
})
