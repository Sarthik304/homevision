// Copying rooms: one to twenty copies of the chosen rooms side by side (each the same way round or the mirror image of its neighbour), or one
// copy of them on another floor. A copy is a whole new set of rooms with everything in them and an id of its own for every one of them.
// Framework-free, for testing. Only the copies are made here (the originals are not touched, and nothing is added to the plan).
import { MAX_LEVELS, levelOf } from '../constants/levels'
import { houseExtent } from './dimensionLines'
import { flipRooms } from './flipLayout'
import { canFlip, tidy } from './flipRoom'
import { isOutside } from './furnitureOutside'
import { nextId } from './id'
import { MAX_WALL_PAPERS, countPapers, limitPapers } from './wallPapers'

export const MAX_COPIES = 20
// (the most rooms sanitizeRooms.js keeps when a design is opened: a plan with more would lose the rest)
export const MAX_ROOMS = 200
const MAX_NAME_LENGTH = 80 // (as long as sanitizeRooms.js lets a name be)

const DIRECTIONS = { right: { x: 1, y: 0, axis: 'x' }, left: { x: -1, y: 0, axis: 'x' }, down: { x: 0, y: 1, axis: 'y' }, up: { x: 0, y: -1, axis: 'y' } }

const refuse = (why) => ({ ok: false, copies: [], why, note: '' })

// a copy of plain data that shares nothing with the original
const deepCopy = (value) => {
  if (Array.isArray(value)) return value.map(deepCopy)
  if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, deepCopy(inner)]))
  return value
}

// A fresh id for each old one, the same fresh id each time the same old one comes up. One of these is made for every kind of thing, for every
// copy: a doorway two copied rooms share gets one new id, which both copies list, and so is shared between the copies and not with the
// originals; and two copies never share an id.
const idMaker = () => {
  const made = new Map()
  return (id) => {
    if (!made.has(id)) made.set(id, nextId())
    return made.get(id)
  }
}

// "Bedroom 1" -> "Bedroom 1 (2)", then "(3)"... whichever is not taken yet (the name of a copy of a copy is the first one's again: "Bedroom 1 (3)")
function copyName(name, taken) {
  const base = (typeof name === 'string' && name.trim() ? name : 'Room').replace(/ \(\d+\)$/, '')
  for (let n = 2; ; n += 1) {
    const suffix = ` (${n})`
    const candidate = `${base.slice(0, MAX_NAME_LENGTH - suffix.length)}${suffix}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
}

// the id makers for one copy of all the picked rooms
const idsForOneCopy = () => ({ rooms: idMaker(), doors: idMaker(), windows: idMaker(), pictures: idMaker(), walls: idMaker(), furniture: idMaker(), stairs: idMaker(), columns: idMaker(), beams: idMaker() })

// one room, copied: ids of its own all the way down (from `ids`), moved by (dx, dy), unlocked, and on `level` when one is given
function copyOne(room, ids, { dx, dy, level, toAnotherFloor }) {
  const fresh = (list, kind) => (Array.isArray(list) ? list.map((item) => ({ ...deepCopy(item), id: ids[kind](item.id) })) : list)
  const copy = deepCopy(room)
  delete copy.locked // (a copy is a new room to place, so it starts unlocked)
  copy.id = ids.rooms(room.id)
  copy.x = tidy(room.x + dx)
  copy.y = tidy(room.y + dy)
  if (level !== null) {
    if (level === 0) delete copy.level
    else copy.level = level
  }
  if (copy.doors) copy.doors = fresh(room.doors, 'doors')
  if (copy.windows) copy.windows = fresh(room.windows, 'windows')
  if (copy.pictures) copy.pictures = fresh(room.pictures, 'pictures')
  if (copy.interiorWalls) {
    copy.interiorWalls = room.interiorWalls.map((wall) => ({
      ...deepCopy(wall),
      id: ids.walls(wall.id),
      ...(wall.doors ? { doors: fresh(wall.doors, 'doors') } : {}),
      ...(wall.windows ? { windows: fresh(wall.windows, 'windows') } : {}),
      ...(wall.pictures ? { pictures: fresh(wall.pictures, 'pictures') } : {}),
    }))
  }
  if (copy.furniture) copy.furniture = fresh(toAnotherFloor ? room.furniture.filter((piece) => !isOutside(piece.type)) : room.furniture, 'furniture')
  if (toAnotherFloor) delete copy.stairs // (the stairs below show as an opening in the floor above; they are not repeated on a new floor)
  else if (copy.stairs) copy.stairs = fresh(room.stairs, 'stairs')
  if (copy.columns) copy.columns = fresh(room.columns, 'columns')
  if (copy.beams) copy.beams = fresh(room.beams, 'beams')
  return copy
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// What is left out of a copy on another floor, in words ('' when nothing is).
function leftOutNote(chosen) {
  const stairs = chosen.reduce((n, room) => n + (room.stairs ?? []).length, 0)
  const outside = chosen.reduce((n, room) => n + (room.furniture ?? []).filter((piece) => isOutside(piece.type)).length, 0)
  const parts = [stairs > 0 ? plural(stairs, 'staircase', 'staircases') : '', outside > 0 ? `${plural(outside, 'piece', 'pieces')} standing outside the house` : ''].filter(Boolean)
  return parts.length > 0 ? `Left out of the copy: ${parts.join(' and ')}, which are not repeated on another floor.` : ''
}

// -> { ok, copies, why, note }: the copies only (the originals are not in `copies`, and are not changed), or ok false and `why` in words.
// `ids` picks the rooms to copy out of `rooms`. Options:
//   direction  'right' | 'left' | 'up' | 'down': the side the copies go, the first one next to the picked rooms, the next one beyond it...
//   gap        metres between one copy and the next (0: they touch, and so share a wall), 0 or more
//   count      how many copies, 1 to MAX_COPIES
//   mirror     false: each copy is the same way round as the rooms. true: each is the mirror image of the one before it across the line the two
//              share (the middle of the gap), so the first copy is the mirror image of the original and the second faces the way it does
//   toLevel    a floor number (0 is the ground floor), to make one copy of the rooms at the same place on that floor instead: `direction`, `gap`
//              and `count` are ignored, except that with `mirror` the direction still says which way it is mirrored (left or right: left to
//              right; up or down: top to bottom). Stairs and the pieces standing outside the house are not repeated on another floor, and `note` says so.
// A copy's rooms are named "Bedroom 1 (2)", "Bedroom 1 (3)"... a name no room on the plan has.
// A copy of a copy is as good as a copy of the original: the same ids are never used twice.
export function copyRooms(rooms, ids, options = {}) {
  const { direction = 'right', gap = 0, count = 1, mirror = false, toLevel = null } = options
  const picked = new Set(ids ?? [])
  const chosen = rooms.filter((room) => picked.has(room.id))
  if (chosen.length === 0) return refuse('Pick at least one room to copy.')

  const toAnotherFloor = toLevel !== null && toLevel !== undefined
  if (toAnotherFloor) {
    if (!Number.isInteger(toLevel) || toLevel < 0 || toLevel >= MAX_LEVELS) return refuse(`A house can have floors 0 (the ground floor) to ${MAX_LEVELS - 1}.`)
    if (new Set(chosen.map(levelOf)).size > 1) return refuse('The rooms you picked are on different floors, so they cannot all be copied to one floor.')
    if (levelOf(chosen[0]) === toLevel) return refuse('These rooms are already on that floor.')
  }
  const wanted = toAnotherFloor ? 1 : count
  if (!Number.isInteger(wanted) || wanted < 1 || wanted > MAX_COPIES) return refuse(`You can make from 1 to ${MAX_COPIES} copies at a time.`)
  if (!toAnotherFloor && !(gap >= 0 && Number.isFinite(gap))) return refuse('The gap between the copies has to be 0 or more.')
  const way = DIRECTIONS[direction] ?? (toAnotherFloor && !mirror ? DIRECTIONS.right : null) // (the direction only matters for a copy on another floor when it is mirrored)
  if (!way) return refuse('Choose which side the copies go: right, left, above or below.')
  if (mirror) {
    const blocked = chosen.map(canFlip).find((check) => !check.ok)
    if (blocked) return refuse(blocked.why)
  }
  if (rooms.length + chosen.length * wanted > MAX_ROOMS) return refuse(`A plan can hold up to ${MAX_ROOMS} rooms, and this would make ${rooms.length + chosen.length * wanted}.`)

  const box = houseExtent(chosen)
  const step = (way.axis === 'x' ? box.right - box.left : box.bottom - box.top) + (toAnotherFloor ? 0 : gap)
  const middle = way.axis === 'x' ? (box.left + box.right) / 2 : (box.top + box.bottom) / 2
  const taken = new Set(rooms.map((room) => (room.name ?? '').toLowerCase()))
  const copies = []
  for (let k = 1; k <= wanted; k += 1) {
    const reach = toAnotherFloor ? 0 : k * step
    const fresh = idsForOneCopy() // (one for the whole copy, so a doorway two of its rooms share stays one doorway)
    let made = chosen.map((room) => copyOne(room, fresh, { dx: way.x * reach, dy: way.y * reach, level: toAnotherFloor ? toLevel : null, toAnotherFloor }))
    // every other copy is the mirror image of the one before it: the same as the original moved along and then flipped about its own middle
    if (mirror && (toAnotherFloor || k % 2 === 1)) {
      const flipped = flipRooms(made, made.map((room) => room.id), way.axis, { about: tidy(middle + way.x * reach + way.y * reach) })
      made = flipped.rooms
    }
    made.forEach((room) => {
      room.name = copyName(room.name, taken)
      taken.add(room.name.toLowerCase())
    })
    copies.push(...made)
  }
  // a plan only holds so many wallpapers: the copies are the ones that go without (a copy is a plain room as far as saving it goes)
  const kept = limitPapers([...rooms, ...copies]).slice(rooms.length)
  const without = countPapers(copies) - countPapers(kept)
  const wallpaperNote = without > 0 ? `${without === 1 ? 'One wallpaper was' : `${without} wallpapers were`} left off the copies: a plan holds up to ${MAX_WALL_PAPERS}.` : ''
  return { ok: true, copies: kept, why: '', note: [toAnotherFloor ? leftOutNote(chosen) : '', wallpaperNote].filter(Boolean).join(' ') }
}
