// The pictures of the furniture picker (components/ui/FurniturePreview.jsx): who wants which one, the ones already made, and the order they
// are made in. The 3D drawing itself (components/3d/furniturePreviewRenderer.jsx) is only loaded when the first picture is wanted, and is
// let go of when nothing has asked for one for a while. Pictures are made a few at a time, each batch in an idle moment, so the page keeps
// moving while they appear (on a computer with no graphics card one picture takes about a tenth of a second). Everything that touches the
// browser is passed in, so the order and the timing can be checked without one.
import { previewKey } from './previewFrame'

export const IDLE_RELEASE_MS = 15000 // how long the drawing is kept once the last picture in the queue is made
const BATCH_BUDGET_MS = 12 // a batch goes on to another picture only if it has used less than this
const BATCH_MAX = 3 // and never makes more than this many

// whether a picture can be made here at all: a browser with WebGL (jsdom and old browsers have none), and not on a data-saver connection
export function canDrawPreviews() {
  if (typeof window === 'undefined' || typeof window.WebGLRenderingContext === 'undefined') return false
  if (typeof navigator !== 'undefined' && navigator.connection?.saveData) return false
  return true
}

const idleSchedule = (run) => {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 400 })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(run, 32)
  return () => clearTimeout(id)
}

// `load()` -> a promise of the drawing: { draw(preset) -> a picture's data URL, or a promise of one (or throws), release() }. It rejects when it cannot be made.
// `canDraw()`: whether to try at all. `schedule(run)` -> a function that cancels it. `now()`: milliseconds.
export function createPreviewService({ load, canDraw = canDrawPreviews, schedule = idleSchedule, now = () => performance.now(), idleMs = IDLE_RELEASE_MS, releaseTimer = setTimeout, clearReleaseTimer = clearTimeout } = {}) {
  const pictures = new Map() // key -> data URL
  const failed = new Set() // keys that could not be drawn (they keep their swatch, and are not tried again)
  const listeners = new Map() // key -> Set of callbacks
  const wanted = new Map() // key -> { preset, count } for the pictures someone on screen is waiting for, in the order they were asked for
  let drawing = null // the loaded drawing
  let loading = null // the promise of it while it loads
  let unavailable = false // the drawing could not be made (no WebGL after all): nobody is asked again
  let cancelTick = null
  let running = false // a batch is being made (a picture can take several moments to be ready: the graphics card compiles its programs beside the page)
  let releaseId = null
  let drawn = 0 // (counted, for tests)

  const notify = (key) => listeners.get(key)?.forEach((callback) => callback())

  function clearRelease() {
    if (releaseId !== null) clearReleaseTimer(releaseId)
    releaseId = null
  }

  function armRelease() {
    clearRelease()
    if (!drawing) return
    releaseId = releaseTimer(() => {
      releaseId = null
      if (wanted.size > 0 || !drawing) return
      const done = drawing
      drawing = null
      try {
        done.release()
      } catch {
        // (letting go of it is best effort)
      }
    }, idleMs)
  }

  function next() {
    for (const [key, entry] of wanted) if (!pictures.has(key) && !failed.has(key)) return { key, preset: entry.preset }
    return null
  }

  function give(key) {
    wanted.delete(key)
    notify(key)
  }

  async function batch() {
    cancelTick = null
    if (unavailable || !drawing || running) return
    running = true
    const started = now()
    let made = 0
    for (let item = next(); item && made < BATCH_MAX && (made === 0 || now() - started < BATCH_BUDGET_MS); item = next()) {
      try {
        const picture = await drawing.draw(item.preset)
        if (typeof picture === 'string' && picture.startsWith('data:image')) pictures.set(item.key, picture)
        else failed.add(item.key)
      } catch {
        failed.add(item.key)
      }
      drawn += 1
      made += 1
      give(item.key)
    }
    running = false
    if (!drawing) return
    if (next()) cancelTick = schedule(batch)
    else {
      wanted.clear()
      armRelease()
    }
  }

  async function start() {
    if (cancelTick || loading || running || unavailable) return
    if (drawing) {
      cancelTick = schedule(batch)
      return
    }
    loading = load()
    try {
      drawing = await loading
    } catch {
      unavailable = true
      wanted.clear()
      return
    } finally {
      loading = null
    }
    if (next()) cancelTick = schedule(batch)
    else armRelease()
  }

  return {
    // the picture for this piece if it has been made, else undefined
    peek: (preset) => pictures.get(previewKey(preset)),
    // called when that piece's picture is made (or given up on); returns the function that stops it
    subscribe(preset, callback) {
      const key = previewKey(preset)
      if (!listeners.has(key)) listeners.set(key, new Set())
      listeners.get(key).add(callback)
      return () => {
        listeners.get(key)?.delete(callback)
        if (listeners.get(key)?.size === 0) listeners.delete(key)
      }
    },
    // somebody is looking at this piece: make its picture. Returns the function to call when they stop looking (a piece nobody is looking at
    // any more, that has not been made yet, is dropped from the queue).
    want(preset) {
      const key = previewKey(preset)
      if (pictures.has(key) || failed.has(key) || unavailable || !canDraw()) return () => {}
      const entry = wanted.get(key)
      if (entry) entry.count += 1
      else wanted.set(key, { preset, count: 1 })
      clearRelease()
      start()
      let held = true
      return () => {
        if (!held) return
        held = false
        const current = wanted.get(key)
        if (!current) return
        current.count -= 1
        if (current.count <= 0) wanted.delete(key)
      }
    },
    // for tests and for a clean start
    stats: () => ({ made: pictures.size, drawn, waiting: wanted.size, loaded: drawing !== null, unavailable, failed: failed.size }),
    reset() {
      if (cancelTick) cancelTick()
      cancelTick = null
      clearRelease()
      drawing?.release()
      drawing = null
      pictures.clear()
      failed.clear()
      wanted.clear()
      unavailable = false
    },
  }
}

// the one the app uses: the drawing is a separate file, loaded the first time a picture is wanted (and open() makes its graphics context, which
// fails in a browser that has none: then nobody is asked again)
export const previewService = createPreviewService({ load: () => import('../components/3d/furniturePreviewRenderer').then((m) => m.default.open()) })
