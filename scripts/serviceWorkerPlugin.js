import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

// files that live in /public rather than in the build's own output, but belong in the offline copy
export const PUBLIC_FILES = ['manifest.webmanifest', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'logo-small.png']

// the service worker's source with its two placeholders filled in: a version that changes whenever the
// set of built files does (so the old saved copy is replaced), and the list of files to save
export function renderServiceWorker(template, builtFiles) {
  const files = [...new Set([...builtFiles, ...PUBLIC_FILES])].sort()
  const version = createHash('sha1').update(files.join('|')).digest('hex').slice(0, 10)
  const urls = ['/', ...files.map((file) => `/${file}`)]
  return template.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(urls, null, 2))
}

// Vite plugin: writes the finished service worker next to the built app as /sw.js
export default function serviceWorkerPlugin() {
  return {
    name: 'homevision-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const template = readFileSync(new URL('../sw/service-worker.template.js', import.meta.url), 'utf8')
      const built = Object.keys(bundle).filter((file) => /\.(js|css)$/.test(file))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: renderServiceWorker(template, built) })
    },
  }
}
