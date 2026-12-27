import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

// files that live in /public rather than in the build's own output, but belong in the offline copy
export const PUBLIC_FILES = ['manifest.webmanifest', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'logo-small.png', 'how-it-works/how-it-works.css']

// plain pages that are not the editor (public/how-it-works/index.html): saved under their own address, and never answered with
// the editor's page (see the worker's staticPageAddress)
export const STATIC_PAGES = ['/how-it-works/']

// the service worker's source with its placeholders filled in: a version that changes whenever the
// set of built files does (so the old saved copy is replaced), the list of files to save, and the plain pages
export function renderServiceWorker(template, builtFiles) {
  const files = [...new Set([...builtFiles, ...PUBLIC_FILES])].sort()
  const version = createHash('sha1').update(files.join('|')).digest('hex').slice(0, 10)
  const urls = ['/', ...STATIC_PAGES, ...files.map((file) => `/${file}`)]
  return template
    .replace('__VERSION__', version)
    .replace('__PRECACHE__', JSON.stringify(urls, null, 2))
    .replace('__PAGES__', JSON.stringify(STATIC_PAGES))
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
