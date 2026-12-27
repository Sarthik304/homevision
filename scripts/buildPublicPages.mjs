// Writes the public "How it works" page (public/how-it-works/index.html) from the app's own constants, so its ready-made-home
// numbers, its disclaimer and its answers are the app's and cannot drift from it. Run by `npm run build` before the app is built
// (the page is committed too, so it also works without this step); `node scripts/buildPublicPages.mjs --check` writes nothing and
// exits 1 if the committed page is out of date.
//
// The constants are ordinary ES modules that import each other without ".js" (the way Vite resolves them), which plain Node
// cannot follow, so Vite's own loader reads them. It is a dependency the project already has; nothing is started on a port.
import { createServer } from 'vite'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPageData, isPhotoImportPaused, renderHowItWorks } from './publicPages.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const target = fileURLToPath(new URL('../public/how-it-works/index.html', import.meta.url))
const check = process.argv.includes('--check')

const server = await createServer({
  root,
  configFile: false, // (the app's own config adds the React plugin and the service worker: neither is needed to read three constants files)
  logLevel: 'silent',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})

let html
try {
  const [templates, disclaimer, help] = await Promise.all([
    server.ssrLoadModule('/src/constants/templates.js'),
    server.ssrLoadModule('/src/constants/disclaimer.js'),
    server.ssrLoadModule('/src/constants/helpTopics.js'),
  ])
  const photoImportPaused = isPhotoImportPaused({
    navbarSource: readFileSync(new URL('../src/components/ui/Navbar.jsx', import.meta.url), 'utf8'),
    startScreenSource: readFileSync(new URL('../src/components/ui/StartScreen.jsx', import.meta.url), 'utf8'),
  })
  const data = buildPageData(
    { TEMPLATES: templates.TEMPLATES, buildTemplate: templates.buildTemplate, DISCLAIMER: disclaimer.DISCLAIMER, DISCLAIMER_SHORT: disclaimer.DISCLAIMER_SHORT, HELP_TOPICS: help.HELP_TOPICS },
    { photoImportPaused }
  )
  html = renderHowItWorks(data)
} finally {
  await server.close()
}

const current = existsSync(target) ? readFileSync(target, 'utf8') : null
if (check) {
  if (current !== html) {
    console.error('public/how-it-works/index.html is out of date with the app. Run: node scripts/buildPublicPages.mjs')
    process.exit(1)
  }
  console.log('public/how-it-works/index.html is up to date')
} else if (current === html) {
  console.log('public/how-it-works/index.html is already up to date')
} else {
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, html)
  console.log('wrote public/how-it-works/index.html')
}
