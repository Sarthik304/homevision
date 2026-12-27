import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { PUBLIC_FILES, STATIC_PAGES, renderServiceWorker } from '../scripts/serviceWorkerPlugin'

const ORIGIN = 'https://app.test'
const template = readFileSync(new URL('./service-worker.template.js', import.meta.url), 'utf8')
const SOURCE = renderServiceWorker(template, ['assets/app-1.js', 'assets/app-1.css'])
const abs = (key) => new URL(typeof key === 'string' ? key : key.url, ORIGIN).href

// the browser's cache storage, in memory
function fakeCaches() {
  const stores = new Map()
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const store = stores.get(name)
    return {
      match: async (key) => store.get(abs(key))?.clone(),
      put: async (key, response) => void store.set(abs(key), response),
      add: async (key) => {
        const response = await fakeFetch(abs(key))
        if (!response.ok) throw new Error('bad response')
        store.set(abs(key), response)
      },
    }
  }
  return { stores, open, keys: async () => [...stores.keys()], delete: async (name) => stores.delete(name) }
}

let network // url -> Response (or a function), plus a log of requests
let online
let fakeFetch

function loadWorker(caches) {
  const handlers = {}
  const self = {
    addEventListener: (type, fn) => (handlers[type] = fn),
    location: { origin: ORIGIN },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  }
  vm.runInNewContext(SOURCE, { self, caches, fetch: (...a) => fakeFetch(...a), Response, URL, setTimeout, clearTimeout, Promise })
  const settle = async (type, event = {}) => {
    const pending = []
    let responded
    handlers[type]({ ...event, waitUntil: (p) => pending.push(p), respondWith: (p) => (responded = p) })
    await Promise.all(pending)
    return responded
  }
  const request = (url, extra = {}) => ({ method: 'GET', url: abs(url), mode: 'cors', ...extra })
  return { self, settle, request }
}

beforeEach(() => {
  network = { log: [] }
  online = true
  fakeFetch = async (input) => {
    const url = abs(input)
    network.log.push(url)
    if (!online) throw new TypeError('offline')
    const entry = network[new URL(url).pathname]
    return entry ? entry() : new Response('not found', { status: 404 })
  }
})
afterEach(() => vi.useRealTimers())

const page = (text) => () => new Response(text, { status: 200 })
const textOf = (response) => response.text()

describe('install', () => {
  it('saves the page and every built file, then takes over at once', async () => {
    Object.assign(network, { '/': page('index'), '/how-it-works/': page('how'), '/assets/app-1.js': page('js'), '/assets/app-1.css': page('css'), '/manifest.webmanifest': page('m'), ...Object.fromEntries(PUBLIC_FILES.map((file) => [`/${file}`, page(file)])) })
    const caches = fakeCaches()
    const { self, settle } = loadWorker(caches)
    await settle('install')
    const saved = [...caches.stores.values()][0]
    expect([...saved.keys()].sort()).toEqual(['/', ...STATIC_PAGES, '/assets/app-1.css', '/assets/app-1.js', ...PUBLIC_FILES.map((file) => `/${file}`)].map(abs).sort())
    expect(self.skipWaiting).toHaveBeenCalled()
  })

  it('carries on when one file cannot be fetched', async () => {
    Object.assign(network, { '/': page('index'), '/assets/app-1.js': page('js') }) // the rest 404
    const caches = fakeCaches()
    const { self, settle } = loadWorker(caches)
    await settle('install')
    expect([...caches.stores.values()][0].size).toBe(2)
    expect(self.skipWaiting).toHaveBeenCalled()
  })
})

describe('activate', () => {
  it('removes saved copies from older versions only, and claims the open pages', async () => {
    const caches = fakeCaches()
    await caches.open('homevision-old')
    await caches.open('someone-elses-cache')
    const { self, settle } = loadWorker(caches)
    await caches.open((await caches.keys()).find((n) => n === 'homevision-old')) // still there
    await settle('install')
    await settle('activate')
    const names = await caches.keys()
    expect(names).not.toContain('homevision-old')
    expect(names).toContain('someone-elses-cache')
    expect(names.filter((n) => n.startsWith('homevision-'))).toHaveLength(1) // this version's
    expect(self.clients.claim).toHaveBeenCalled()
  })
})

describe('fetch: what it leaves alone', () => {
  it.each([
    ['a POST', { method: 'POST', url: `${ORIGIN}/api/analyze-layout` }],
    ['the photo-import endpoint', { method: 'GET', url: `${ORIGIN}/api/analyze-layout` }],
    ['another site', { method: 'GET', url: 'https://abc.supabase.co/rest/v1/designs' }],
  ])('does not touch %s', async (_name, request) => {
    const { settle } = loadWorker(fakeCaches())
    expect(await settle('fetch', { request: { mode: 'cors', ...request } })).toBeUndefined()
  })
})

describe('fetch: the page', () => {
  it('comes from the network when online, and is saved for next time', async () => {
    network['/'] = page('fresh page')
    const caches = fakeCaches()
    const { settle, request } = loadWorker(caches)
    const response = await settle('fetch', { request: request('/', { mode: 'navigate' }) })
    expect(await textOf(response)).toBe('fresh page')
    expect(await textOf([...caches.stores.values()][0].get(abs('/')))).toBe('fresh page')
  })

  it('comes from the saved copy when offline — for a share link too', async () => {
    network['/'] = page('saved page')
    const caches = fakeCaches()
    const { settle, request } = loadWorker(caches)
    await settle('fetch', { request: request('/', { mode: 'navigate' }) }).then(textOf)
    online = false
    const response = await settle('fetch', { request: request('/?design=abc', { mode: 'navigate' }) })
    expect(await textOf(response)).toBe('saved page')
  })

  it('falls back to the saved copy when the network is too slow', async () => {
    network['/'] = page('saved page')
    const caches = fakeCaches()
    const { settle, request } = loadWorker(caches)
    await settle('fetch', { request: request('/', { mode: 'navigate' }) }).then(textOf)

    vi.useFakeTimers()
    fakeFetch = () => new Promise(() => {}) // never answers
    const pending = settle('fetch', { request: request('/', { mode: 'navigate' }) })
    await vi.advanceTimersByTimeAsync(4100)
    expect(await textOf(await pending)).toBe('saved page')
  })

  it('is a plain network error when offline with nothing saved', async () => {
    online = false
    const { settle, request } = loadWorker(fakeCaches())
    const response = await settle('fetch', { request: request('/', { mode: 'navigate' }) })
    expect(response.type).toBe('error')
  })
})

describe('fetch: the plain "How it works" page', () => {
  const visit = (worker, path) => worker.settle('fetch', { request: worker.request(path, { mode: 'navigate' }) })

  it('comes from the network when online, and is saved under its own address without touching the editor\'s copy', async () => {
    Object.assign(network, { '/': page('editor'), '/how-it-works/': page('how it works') })
    const caches = fakeCaches()
    const worker = loadWorker(caches)
    expect(await textOf(await visit(worker, '/'))).toBe('editor')
    expect(await textOf(await visit(worker, '/how-it-works/'))).toBe('how it works')
    const saved = [...caches.stores.values()][0]
    expect(await textOf(saved.get(abs('/how-it-works/')))).toBe('how it works')
    expect(await textOf(saved.get(abs('/')))).toBe('editor') // (it used to be overwritten by whatever page was opened last)
  })

  it('is its own saved copy offline, never the editor, with or without the closing slash', async () => {
    Object.assign(network, { '/': page('editor'), '/how-it-works/': page('how it works') })
    const worker = loadWorker(fakeCaches())
    await visit(worker, '/').then(textOf)
    await visit(worker, '/how-it-works/').then(textOf)
    online = false
    expect(await textOf(await visit(worker, '/how-it-works/'))).toBe('how it works')
    expect(await textOf(await visit(worker, '/how-it-works'))).toBe('how it works')
    expect(await textOf(await visit(worker, '/how-it-works/index.html'))).toBe('how it works')
    expect(await textOf(await visit(worker, '/'))).toBe('editor') // and the editor is still the editor
  })

  it('is a plain network error offline when it was never saved, not the editor\'s page', async () => {
    network['/'] = page('editor')
    const worker = loadWorker(fakeCaches())
    await visit(worker, '/').then(textOf)
    online = false
    expect((await visit(worker, '/how-it-works/')).type).toBe('error')
  })

  it('is saved when the worker installs, so it opens offline after one visit to the app', async () => {
    Object.assign(network, { '/': page('editor'), '/how-it-works/': page('how it works') })
    const caches = fakeCaches()
    const worker = loadWorker(caches)
    await worker.settle('install')
    online = false
    expect(await textOf(await visit(worker, '/how-it-works/'))).toBe('how it works')
  })

  it.each(['/robots.txt', '/sitemap.xml', '/og-image.png'])('leaves %s opened as a page to the network, and does not replace the editor\'s saved copy', async (path) => {
    network['/'] = page('editor')
    network[path] = page('a file')
    const caches = fakeCaches()
    const worker = loadWorker(caches)
    await visit(worker, '/').then(textOf)
    expect(await visit(worker, path)).toBeUndefined()
    expect(await textOf([...caches.stores.values()][0].get(abs('/')))).toBe('editor')
  })
})

describe('fetch: built files and the rest', () => {
  it('serves a built file from the saved copy without asking the network again', async () => {
    network['/assets/app-1.js'] = page('console.log(1)')
    const { settle, request } = loadWorker(fakeCaches())
    await textOf(await settle('fetch', { request: request('/assets/app-1.js') }))
    network.log.length = 0
    online = false
    expect(await textOf(await settle('fetch', { request: request('/assets/app-1.js') }))).toBe('console.log(1)')
    expect(network.log).toEqual([])
  })

  it('shows a saved public file at once and refreshes it in the background', async () => {
    network['/manifest.webmanifest'] = page('v1')
    const caches = fakeCaches()
    const { settle, request } = loadWorker(caches)
    expect(await textOf(await settle('fetch', { request: request('/manifest.webmanifest') }))).toBe('v1')

    network['/manifest.webmanifest'] = page('v2')
    expect(await textOf(await settle('fetch', { request: request('/manifest.webmanifest') }))).toBe('v1') // saved copy first
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(await textOf([...caches.stores.values()][0].get(abs('/manifest.webmanifest')))).toBe('v2') // then refreshed
  })
})
