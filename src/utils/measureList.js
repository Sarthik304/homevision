// The things to measure on site, worked out from the plan: for each one, what to measure and what the plan says, so someone
// standing in the house can check each against the tape and write down what they find. It also lists the doors and windows as a
// schedule for the architect (the same openings, with their sizes). Framework-free, for testing.
import { DEFAULT_SILL, DOOR_HEIGHT, DOOR_PRESETS, WINDOW_PRESETS, presetLabel } from '../constants/openings'
import { WALL_HEIGHT, levelCount, levelName, levelOf, roomsOnLevel } from '../constants/levels'
import { getQuadEdges, quadCornersOf } from '../constants/quad'
import { cleanText } from './brief'
import { houseExtent } from './dimensionLines'
import { partnerFor } from './sharedOpenings'
import { formatLength } from './units'
import { planThickness, thicknessText } from './wallThickness'
import { plotSizeText } from './plot'
import { boundaryHeight, interiorHeight, isLowered } from './wallHeight'
import { structuralNotes, structureCounts } from './structure'

// how high a door is drawn: every door in HomeVision is this tall (the plan has no door height of its own; see Room3D)
export const STANDARD_DOOR_HEIGHT = DOOR_HEIGHT
const DEFAULT_WINDOW_HEIGHT = 1.2

export const GROUP_TITLES = {
  house: 'The whole house',
  rooms: 'Rooms',
  walls: 'Walls inside rooms',
  doors: 'Doors',
  windows: 'Windows',
  structure: 'Structural notes',
  other: 'Also check',
}

const WALL_WORDS = { top: 'top', bottom: 'bottom', left: 'left', right: 'right', notchV: 'notch (side)', notchH: 'notch (top)' }
const wallWord = (key) => WALL_WORDS[key] ?? key

const both = (a, b, unit) => `${formatLength(a, unit)} × ${formatLength(b, unit)}`

// "Ground floor: " in front of a thing, but only in a house with more than one floor
function floorPrefix(rooms) {
  const several = levelCount(rooms) > 1
  return (room) => (several ? `${levelName(levelOf(room))}, ` : '')
}

// every opening of one kind ('doors' | 'windows') in the plan, once each (one in a wall two rooms share is listed in both rooms), as
// [{ item, room, wall, interiorWall, other }]: `wall` is where it is, `other` the room on its far side when it joins two rooms
function openingsOf(rooms, kind) {
  const seen = new Set()
  const found = []
  rooms.forEach((room) => {
    const add = (item, wall, interiorWall) => {
      if (seen.has(item.id)) return
      seen.add(item.id)
      const other = interiorWall ? null : partnerFor(rooms, room, wall, item.offset, item.width)?.room ?? null
      found.push({ item, room, wall, interiorWall, other })
    }
    ;(room[kind] ?? []).forEach((item) => add(item, item.wall, false))
    ;(room.interiorWalls ?? []).forEach((wall) => (wall[kind] ?? []).forEach((item) => add(item, wall.id, true)))
  })
  return found
}

function whereText({ room, wall, interiorWall, other }, prefix) {
  if (other) return `${prefix(room)}in the wall between ${room.name} and ${other.name}`
  return `${prefix(room)}${interiorWall ? 'on a wall inside' : `on the ${wallWord(wall)} wall of`} ${room.name}`
}

// -> [{ kind: 'door' | 'window', id, name, where, width, height, sill }] (metres): the schedule of doors and windows, in plan order
export function openingSchedule(rooms) {
  const prefix = floorPrefix(rooms)
  const rows = []
  openingsOf(rooms, 'doors').forEach((found) => {
    rows.push({
      kind: 'door',
      id: found.item.id,
      name: presetLabel(DOOR_PRESETS, found.item) ?? 'Door',
      where: whereText(found, prefix),
      width: found.item.width,
      height: STANDARD_DOOR_HEIGHT,
      sill: null,
      level: levelOf(found.room),
    })
  })
  openingsOf(rooms, 'windows').forEach((found) => {
    rows.push({
      kind: 'window',
      id: found.item.id,
      name: presetLabel(WINDOW_PRESETS, found.item) ?? 'Window',
      where: whereText(found, prefix),
      width: found.item.width,
      height: found.item.height ?? DEFAULT_WINDOW_HEIGHT,
      sill: found.item.sill ?? DEFAULT_SILL,
      level: levelOf(found.room),
    })
  })
  return rows
}

// the sides of a four-sided room, in metres, from its corners
function quadSides(room) {
  return getQuadEdges(quadCornersOf(room)).map((edge) => Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y))
}

// -> [{ key, group, what, plan }]: every thing to measure. `key` stays the same for the same thing in the same plan (so a tick
// stays with its item); `what` says what to measure; `plan` what the plan says it is, written in `unit`.
export function measureItems(rooms, unit, plot = null) {
  if (rooms.length === 0) return []
  const items = []
  const prefix = floorPrefix(rooms)

  for (let level = 0; level < levelCount(rooms); level += 1) {
    const onFloor = roomsOnLevel(rooms, level)
    if (onFloor.length === 0) continue
    const extent = houseExtent(onFloor)
    const where = levelCount(rooms) > 1 ? `${levelName(level)}: ` : ''
    items.push({ key: `house:${level}:width`, group: 'house', what: `${where}Overall width, from the outside of one end wall to the other`, plan: formatLength(extent.right - extent.left, unit) })
    items.push({ key: `house:${level}:depth`, group: 'house', what: `${where}Overall depth, from the front wall to the back wall`, plan: formatLength(extent.bottom - extent.top, unit) })
  }

  rooms.forEach((room) => {
    const name = `${prefix(room)}${room.name}`
    if (room.shape === 'quad') {
      items.push({ key: `room:${room.id}`, group: 'rooms', what: `${name}: all four sides`, plan: quadSides(room).map((side) => formatLength(side, unit)).join(', ') })
    } else if (room.shape === 'L') {
      items.push({ key: `room:${room.id}`, group: 'rooms', what: `${name}: width × depth, and the corner cut out of it`, plan: `${both(room.width, room.height, unit)}; cut-out ${both(room.notchWidth ?? 0, room.notchHeight ?? 0, unit)}` })
    } else {
      items.push({ key: `room:${room.id}`, group: 'rooms', what: `${name}: width × depth`, plan: both(room.width, room.height, unit) })
    }
  })

  rooms.forEach((room) => {
    ;(room.interiorWalls ?? []).forEach((wall, i) => {
      const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
      items.push({ key: `wall:${room.id}:${wall.id}`, group: 'walls', what: `${prefix(room)}${room.name}: wall inside the room${(room.interiorWalls ?? []).length > 1 ? ` (${i + 1})` : ''}, its length`, plan: formatLength(length, unit) })
    })
  })

  openingSchedule(rooms).forEach((row) => {
    if (row.kind === 'door') items.push({ key: `door:${row.id}`, group: 'doors', what: `${row.name}, ${row.where}: width of the opening`, plan: formatLength(row.width, unit) })
    else items.push({ key: `window:${row.id}`, group: 'windows', what: `${row.name}, ${row.where}: width × height, and how high the sill is`, plan: `${both(row.width, row.height, unit)}, sill ${formatLength(row.sill, unit)}` })
  })

  // the columns, the beams and the walls marked load-bearing: where each is, to be checked against the building (these are the person's own notes)
  structuralNotes(rooms, unit).forEach(({ room, floor, columns, beams, walls }) => {
    columns.forEach(({ id, detail }, i) => items.push({ key: `column:${id}`, group: 'structure', what: `${floor}${room.name}: column${columns.length > 1 ? ` (${i + 1})` : ''}, where it stands and how big it is`, plan: detail }))
    beams.forEach(({ id, detail }, i) => items.push({ key: `beam:${id}`, group: 'structure', what: `${floor}${room.name}: beam${beams.length > 1 ? ` (${i + 1})` : ''}, where it starts and ends, how long it is and how big it is, and how far it hangs below the ceiling`, plan: detail }))
    walls.forEach(({ key, name }) => items.push({ key: `bearing:${room.id}:${key}`, group: 'structure', what: `${floor}${room.name}: ${name.toLowerCase()}, marked load-bearing. Ask your architect or structural engineer to confirm it before it is moved or removed`, plan: 'marked load-bearing' }))
  })

  const { outer, inner } = planThickness(rooms)
  const thick = (value) => (value === null ? 'differs' : thicknessText(value, unit))
  items.push({ key: 'other:ceiling', group: 'other', what: 'Height from floor to ceiling', plan: formatLength(WALL_HEIGHT, unit) })
  // the walls set lower than the rest (a half wall, a counter wall): each one's height is worth checking
  rooms.forEach((room) => {
    Object.keys(room.wallHeights ?? {}).forEach((key) => {
      if (isLowered(boundaryHeight(room, key)) && room.walls?.[key]) items.push({ key: `lowered:${room.id}:${key}`, group: 'other', what: `${prefix(room)}${room.name}: height of the ${wallWord(key)} wall, which is lower than the rest`, plan: formatLength(boundaryHeight(room, key), unit) })
    })
    ;(room.interiorWalls ?? []).forEach((wall, i) => {
      if (isLowered(interiorHeight(wall))) items.push({ key: `lowered:${room.id}:${wall.id}`, group: 'other', what: `${prefix(room)}${room.name}: height of the wall inside the room${(room.interiorWalls ?? []).length > 1 ? ` (${i + 1})` : ''}, which is lower than the rest`, plan: formatLength(interiorHeight(wall), unit) })
    })
  })
  items.push({ key: 'other:thickness', group: 'other', what: 'How thick the outside walls and the inside walls are', plan: `outside ${thick(outer)}, inside ${thick(inner)}` })
  const { columns: columnCount, beams: beamCount } = structureCounts(rooms)
  const marked = [columnCount > 0 && `${columnCount} ${columnCount === 1 ? 'column' : 'columns'}`, beamCount > 0 && `${beamCount} ${beamCount === 1 ? 'beam' : 'beams'}`].filter(Boolean)
  items.push({ key: 'other:columns', group: 'other', what: 'Columns and beams: where each one stands, and how big it is', plan: marked.length > 0 ? `${marked.join(' and ')} ${marked.length === 1 && columnCount + beamCount === 1 ? 'is' : 'are'} on the plan (see Structural notes)` : 'not on the plan' })
  items.push({ key: 'other:plot', group: 'other', what: 'The plot: the length of each side, and where the corners are', plan: plot ? plotSizeText(plot, unit) : 'not on the plan' })
  return items
}

// the items split by group, in the order of GROUP_TITLES, leaving out a group with nothing in it -> [{ group, title, items }]
export function groupedItems(items) {
  return Object.keys(GROUP_TITLES)
    .map((group) => ({ group, title: GROUP_TITLES[group], items: items.filter((item) => item.group === group) }))
    .filter((entry) => entry.items.length > 0)
}

// ---- what has been ticked, and what was measured: kept in this browser (it is for a site visit, with this plan, on this device)

const KEY = 'homevision:measure-checks'
const MAX_SCOPES = 20
const MAX_PER_SCOPE = 600
export const MAX_MEASURED = 24

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function readAll() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY))
    return isObject(data) ? data : {}
  } catch {
    return {}
  }
}

// -> { [itemKey]: { done: boolean, measured: string } } for the plan called `scope` (a saved design's id, or 'plan'), cleaned
export function readChecks(scope) {
  const saved = readAll()[scope]
  if (!isObject(saved)) return {}
  const clean = {}
  Object.entries(saved)
    .slice(0, MAX_PER_SCOPE)
    .forEach(([key, value]) => {
      if (!isObject(value)) return
      const measured = cleanText(value.measured, MAX_MEASURED).replace(/\n/g, ' ')
      if (value.done === true || measured) clean[key] = { done: value.done === true, measured }
    })
  return clean
}

// -> whether it could be kept (storage can be switched off or full: then the ticks last only until the page is closed)
export function writeChecks(scope, checks) {
  try {
    const all = readAll()
    delete all[scope] // (so the plan last worked on comes last)
    const entries = Object.entries(checks).filter(([, value]) => value.done || value.measured)
    all[scope] = Object.fromEntries(entries.slice(0, MAX_PER_SCOPE))
    const scopes = Object.keys(all)
    scopes.slice(0, Math.max(0, scopes.length - MAX_SCOPES)).forEach((old) => delete all[old])
    localStorage.setItem(KEY, JSON.stringify(all))
    return true
  } catch {
    return false
  }
}
