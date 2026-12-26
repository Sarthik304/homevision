// The camera angles a person saves in the 3D view ("Kitchen from the garden"), and the one of them the plan pack draws its 3D picture from.
// They are a view choice of the browser, like the roof (store/useRoofStore.js): kept in this browser's localStorage, for each design
// on its own, and never saved with a design, put in a share link or sent anywhere. Storage can be blocked or full: then an angle
// still works until the page is closed (the control keeps its own copy), and `writeViews` says it was not kept.
import { nextId } from './id'
import { roundView } from './cameraViews'
import useDesignsStore from '../store/useDesignsStore'

const KEY = 'homevision:views'
export const MAX_VIEWS = 10 // angles kept for one design
export const MAX_NAME_LENGTH = 24
const MAX_DESIGNS = 40 // designs that have angles kept: the oldest go first

export const emptyViews = () => ({ list: [], pack: null })

// which design the angles belong to: the saved one open now, or the plan on screen that is not saved yet
export const viewsScope = () => useDesignsStore.getState().activeDesignId ?? 'plan'

const isPoint = (value) => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n))

// a name as it is kept: one line, no stray spaces, not longer than a button can show
export const cleanName = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trim() : '')

// anything kept earlier (or damaged) -> { list, pack } that is safe to use: only well-formed angles, each with a name and an id
export function cleanViews(raw) {
  const seen = new Set()
  const list = (Array.isArray(raw?.list) ? raw.list : [])
    .filter((view) => view && typeof view.id === 'string' && view.id && !seen.has(view.id) && seen.add(view.id) && cleanName(view.name) && isPoint(view.position) && isPoint(view.target))
    .slice(0, MAX_VIEWS)
    .map(({ id, name, position, target }) => ({ id, name: cleanName(name), ...roundView({ position, target }) }))
  return { list, pack: list.some((view) => view.id === raw?.pack) ? raw.pack : null }
}

function readAll() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY))
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {}
  } catch {
    return {}
  }
}

export const readViews = (scope) => cleanViews(readAll()[scope])

// -> true when it was kept in this browser
export function writeViews(scope, views) {
  try {
    const all = readAll()
    delete all[scope] // (so the design just changed is the newest)
    if (views.list.length > 0) all[scope] = { list: views.list, pack: views.pack }
    const scopes = Object.keys(all)
    for (const old of scopes.slice(0, Math.max(0, scopes.length - MAX_DESIGNS))) delete all[old]
    localStorage.setItem(KEY, JSON.stringify(all))
    return true
  } catch {
    return false
  }
}

// the angle the plan pack draws its 3D picture from for this design: { position, target } or null (then it uses the view on screen)
export function packView(scope = viewsScope()) {
  const { list, pack } = readViews(scope)
  const view = list.find((candidate) => candidate.id === pack)
  return view ? { position: view.position, target: view.target } : null
}

// "Angle 1", "Angle 2"…: the first one nobody has used
export function suggestedName(list) {
  const used = new Set(list.map((view) => view.name.toLowerCase()))
  for (let n = 1; ; n += 1) if (!used.has(`angle ${n}`)) return `Angle ${n}`
}

// Keeps the camera's current view under a name (a blank name gets the next "Angle n"). A name already in use is that angle
// again: it is moved to where the camera is now. -> { views, outcome: 'saved' | 'updated' | 'full', view }
export function saveView(views, rawName, current, makeId = nextId) {
  const name = cleanName(rawName) || suggestedName(views.list)
  const same = views.list.find((view) => view.name.toLowerCase() === name.toLowerCase())
  if (same) {
    const view = { ...same, name, ...roundView(current) }
    return { views: { ...views, list: views.list.map((candidate) => (candidate === same ? view : candidate)) }, outcome: 'updated', view }
  }
  if (views.list.length >= MAX_VIEWS) return { views, outcome: 'full', view: null }
  const view = { id: makeId(), name, ...roundView(current) }
  return { views: { ...views, list: [...views.list, view] }, outcome: 'saved', view }
}

export const removeView = (views, id) => ({ list: views.list.filter((view) => view.id !== id), pack: views.pack === id ? null : views.pack })

// the star: this angle is the one the plan pack uses (the same again takes it off)
export const togglePackView = (views, id) => (views.list.some((view) => view.id === id) ? { ...views, pack: views.pack === id ? null : id } : views)
