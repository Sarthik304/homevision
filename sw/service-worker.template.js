/* HomeVision's service worker: after a first visit the app opens with no connection. The build fills in
   the two placeholders below and writes the result out as /sw.js (see scripts/serviceWorkerPlugin.js).
   - the app's own files (the page, scripts, styles) are saved when the worker installs, so 2D, 3D and
     everything else work offline, including the 3D view's code;
   - the page itself is fetched from the network first, so a new version arrives as soon as you're online,
     and the saved copy is only used when the network is down or slow;
   - the app's saved designs (Supabase), the photo-import endpoint and other sites' files are left alone. */
const VERSION = '__VERSION__'
const PRECACHE = __PRECACHE__
const CACHE = `homevision-${VERSION}`
// A script loaded by the page is asked for slightly differently (with an Origin header) from the plain
// request used to save it, and the server marks its files "Vary: Origin" — which would make every saved
// copy look like the wrong one. Our files are the same either way.
const MATCH = { ignoreVary: true }
const NAVIGATION_TIMEOUT_MS = 4000

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // one missing file must not stop the rest being saved
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('homevision-') && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  )
})

async function networkFirstPage(request) {
  const cache = await caches.open(CACHE)
  try {
    const response = await withTimeout(fetch(request), NAVIGATION_TIMEOUT_MS)
    if (response.ok) cache.put('/', response.clone()) // every address (a share link included) is the same page
    return response
  } catch {
    return (await cache.match('/', MATCH)) ?? Response.error()
  }
}

// files whose names carry a content hash never change, so a saved copy is always right
async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(request, MATCH)
  if (saved) return saved
  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone())
  return response
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(request, MATCH)
  const refreshed = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone())
      return response
    })
    .catch(() => saved ?? Response.error())
  return saved ?? refreshed
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return // not ours to keep
  if (request.mode === 'navigate') event.respondWith(networkFirstPage(request))
  else if (url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(request))
  else event.respondWith(staleWhileRevalidate(request))
})
