// The thinking behind the Copy and flip card and the store's flipSelection and copySelection: which rooms a choice of "selected rooms, this floor or
// the whole plan" means, what a flip or a copy would do to the plan, and what to say about it in plain words. Framework-free (no store, no React):
// it is given the state and gives back what to put in it, so it can be tested on its own. The geometry itself is flipLayout.js, flipPlan.js and
// copyRooms.js.
//
// The rules chosen here (the layers below only know geometry):
//   - a flip moves rooms, so it is refused, in words, when any room it would move is locked ("unlock it first"); a copy leaves the rooms where they
//     are, so locked rooms can be copied, and every copy starts unlocked
//   - only flipping the whole plan flips the plot (the land) and the north arrow, about the same line as the rooms, so that the picture stays true;
//     flipping the selected rooms or one floor leaves them alone
//   - copying the whole plan side by side leaves the plot alone (there is one piece of land), and says so
//   - copying to another floor puts the copies at the same place on an existing floor, or on a new floor above the top one (never in between: a
//     floor is only a number on its rooms, so one in the middle would mean renumbering the rooms above it)
import { MAX_LEVELS, levelCount, levelName, levelOf, roomsOnLevel } from '../constants/levels'
import { roomExtent } from './dimensionLines'
import { copyRooms } from './copyRooms'
import { flipRooms } from './flipLayout'
import { flipNorth, flipPlot } from './flipPlan'
import { FLIP_AXES, canFlip } from './flipRoom'
import { roomsOutsidePlot } from './plot'
import { roundDisplayLength } from './units'

export const SCOPES = [
  { key: 'selected', label: 'Selected rooms' },
  { key: 'floor', label: 'This floor' },
  { key: 'plan', label: 'Whole plan' },
]

export const COPY_DIRECTIONS = [
  { key: 'right', label: 'Right' },
  { key: 'left', label: 'Left' },
  { key: 'up', label: 'Above' },
  { key: 'down', label: 'Below' },
]

const DIRECTION_WORDS = { right: 'to the right', left: 'to the left', up: 'above', down: 'below' }
const AXIS_WORDS = { x: 'left to right', y: 'top to bottom' }
const TOUCHING = 0.01 // metres: two boxes this close are not on top of each other

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
const refuse = (message) => ({ ok: false, message, patch: null })
const lengthText = (metres, unit) => `${roundDisplayLength(metres, unit, 2)} ${unit}`
const lowerName = (level) => levelName(level).toLowerCase()

// -> { ok, rooms, why }: the rooms a scope means ('selected', 'floor' or 'plan') in `state` (the store's rooms, selection and active floor), in the
// order they are on the plan
export function scopeRooms(state, scope) {
  const { rooms } = state
  if (scope === 'selected') {
    const ids = state.selectedRoomIds?.length > 0 ? state.selectedRoomIds : state.selectedRoomId ? [state.selectedRoomId] : []
    const picked = rooms.filter((room) => ids.includes(room.id))
    if (picked.length > 0) return { ok: true, rooms: picked, why: '' }
    return { ok: false, rooms: [], why: 'Pick a room first (click one on the plan or in the list), or choose This floor or Whole plan.' }
  }
  if (scope === 'floor') {
    const picked = roomsOnLevel(rooms, state.activeLevel ?? 0)
    return picked.length > 0 ? { ok: true, rooms: picked, why: '' } : { ok: false, rooms: [], why: 'There are no rooms on this floor yet.' }
  }
  if (scope === 'plan') return rooms.length > 0 ? { ok: true, rooms, why: '' } : { ok: false, rooms: [], why: 'The plan has no rooms yet.' }
  return { ok: false, rooms: [], why: 'Choose what to work on: the selected rooms, this floor or the whole plan.' }
}

// what a scope is called in a sentence: "Bedroom 1", the 3 selected rooms, the 6 rooms on the ground floor, the whole plan
function whatWords(state, scope, picked) {
  const n = picked.length
  if (scope === 'selected') return n === 1 ? `"${picked[0].name}"` : `the ${n} selected rooms`
  if (scope === 'floor') return `${n === 1 ? 'the room' : `the ${n} rooms`} on ${levelCount(state.rooms) > 1 ? `the ${lowerName(state.activeLevel ?? 0)}` : 'this floor'}`
  return 'the whole plan'
}

// one line under the scope buttons: what the choice means right now
export function scopeSummary(state, scope) {
  const picked = scopeRooms(state, scope)
  if (!picked.ok) return picked.why
  const n = picked.rooms.length
  if (scope === 'selected') return n === 1 ? `"${picked.rooms[0].name}" is picked.` : `${n} rooms are picked.`
  const levels = levelCount(state.rooms)
  if (scope === 'floor') return `${plural(n, 'room', 'rooms')} on the ${lowerName(state.activeLevel ?? 0)}.`
  return `${plural(n, 'room', 'rooms')} on ${plural(levels, 'floor', 'floors')}. Flipping the whole plan flips its plot and north arrow too.`
}

// whether the rooms of a scope can be mirrored at all: { ok, why } (every room can, an L-shaped one too; only an L that has lost the size of its corner
// cannot, see canFlip in flipRoom.js)
export function canMirrorScope(state, scope) {
  const picked = scopeRooms(state, scope)
  if (!picked.ok) return { ok: true, why: '' } // (nothing to say until there is something to mirror)
  const blocked = picked.rooms.map(canFlip).find((check) => !check.ok)
  return blocked ?? { ok: true, why: '' }
}

const lockedWords = (locked) => {
  const [first, ...others] = locked
  if (others.length === 0) return `"${first.name}" is locked, so it cannot be flipped. Unlock it first.`
  return `"${first.name}" and ${plural(others.length, 'other room', 'other rooms')} are locked, so they cannot be flipped. Unlock them first.`
}

// -> { ok, message, patch, flipped }: flipping what `scope` means about its own middle, axis 'x' (left to right) or 'y' (top to bottom).
// `patch` is what to put in the store (the rooms, and for the whole plan the plot and north too), null when it is refused and `message` says why.
// `flipped` (whole plan only) says how the plot and north moved, so undo can move them back: { axis, about, from: { plot, north }, to: { plot, north } }.
export function planFlip(state, scope, axis) {
  const picked = scopeRooms(state, scope)
  if (!picked.ok) return refuse(picked.why)
  if (!FLIP_AXES.includes(axis)) return refuse('Choose to flip left to right or top to bottom.')
  const locked = picked.rooms.filter((room) => room.locked === true)
  if (locked.length > 0) return refuse(lockedWords(locked))
  const result = flipRooms(state.rooms, picked.rooms.map((room) => room.id), axis)
  if (!result.ok) return refuse(result.why)

  const wholePlan = scope === 'plan'
  const plot = wholePlan ? flipPlot(state.plot, axis, result.about) : state.plot
  const north = wholePlan ? flipNorth(state.north, axis) : state.north
  const land = wholePlan ? [state.plot ? 'plot' : '', state.north !== null && state.north !== undefined ? 'north arrow' : ''].filter(Boolean) : []
  const parts = [
    `Flipped ${whatWords(state, scope, picked.rooms)} ${AXIS_WORDS[axis]}${land.length > 0 ? `, with its ${land.join(' and ')}` : ''}.`,
    result.note,
    scope === 'floor' && levelCount(state.rooms) > 1 ? 'The other floors were not flipped, so they may no longer line up: use Whole plan to flip every floor together.' : '',
    'One undo takes it back.',
  ]
  return {
    ok: true,
    message: parts.filter(Boolean).join(' '),
    patch: { rooms: result.rooms, ...(wholePlan ? { plot, north } : {}) },
    flipped: wholePlan ? { axis, about: result.about, from: { plot: state.plot, north: state.north }, to: { plot, north } } : null,
  }
}

// where a copy to "a new floor above" goes: one above the top floor
export const newFloorLevel = (rooms) => levelCount(rooms)

// the line that says what a set of choices will make ("3 copies, each a mirror image of the one before, side by side to the right, touching.")
export function copyPreview({ count = 1, mirror = false, direction = 'right', gap = 0, toLevel = null, levels = 1, unit = 'm' } = {}) {
  if (toLevel !== null && toLevel !== undefined) {
    const where = toLevel >= levels ? `a new floor above (${levelName(toLevel)})` : levelName(toLevel)
    const turned = mirror ? `, mirrored ${direction === 'up' || direction === 'down' ? 'top to bottom' : 'left to right'}` : ''
    return `1 copy on ${where}, at the same place${turned}.`
  }
  const n = Number.isInteger(count) && count >= 1 ? count : 1
  const how = mirror ? (n === 1 ? 'a mirror image' : 'each a mirror image of the one before') : n === 1 ? 'the same way round' : 'all the same way round'
  return `${plural(n, 'copy', 'copies')}, ${how}, side by side ${DIRECTION_WORDS[direction] ?? DIRECTION_WORDS.right}, ${gap > 0 ? `${lengthText(gap, unit)} apart` : 'touching'}.`
}

// whether any of `copies` stands on top of a room in `existing` (rooms of the floor they were copied to)
function sitsOnRooms(existing, copies) {
  const boxes = existing.map(roomExtent)
  return copies.some((copy) => {
    const b = roomExtent(copy)
    return boxes.some((o) => b.left < o.right - TOUCHING && b.right > o.left + TOUCHING && b.top < o.bottom - TOUCHING && b.bottom > o.top + TOUCHING)
  })
}

// -> { ok, message, patch }: copying what `scope` means, with the options of copyRooms.js ({ direction, gap, count, mirror, toLevel }). `patch` is what
// to put in the store: the rooms (the copies after the others), the copies selected, and the view told to show them. null when it is refused
// and `message` says why.
export function planCopy(state, scope, options = {}) {
  const picked = scopeRooms(state, scope)
  if (!picked.ok) return refuse(picked.why)
  const { direction = 'right', gap = 0, count = 1, mirror = false } = options
  const toLevel = options.toLevel ?? null
  const levels = levelCount(state.rooms)
  if (toLevel !== null) {
    if (Number.isInteger(toLevel) && toLevel >= levels && levels >= MAX_LEVELS) return refuse(`A house can have up to ${MAX_LEVELS} floors, and this one already has ${levels}.`)
    if (Number.isInteger(toLevel) && toLevel > levels) return refuse(`There is no ${lowerName(toLevel)} yet. Copy to an existing floor, or to a new floor above (${levelName(levels)}).`)
  }
  const made = copyRooms(state.rooms, picked.rooms.map((room) => room.id), { direction, gap, count, mirror, toLevel })
  if (!made.ok) return refuse(made.why)

  const rooms = [...state.rooms, ...made.copies]
  const ids = made.copies.map((room) => room.id)
  const copiesMade = toLevel !== null ? 1 : count
  const spread = mirror ? (copiesMade === 1 ? 'a mirror image of the original' : 'each a mirror image of the one before') : copiesMade === 1 ? 'the same way round' : 'all the same way round'

  const notes = [made.note] // (what had to be left out of the copies)
  let headline
  if (toLevel !== null) {
    const newFloor = toLevel >= levels
    headline = `Copied ${whatWords(state, scope, picked.rooms)} to ${newFloor ? `a new floor, ${levelName(toLevel)}` : levelName(toLevel)}${mirror ? `, mirrored ${direction === 'up' || direction === 'down' ? 'top to bottom' : 'left to right'}` : ''}.`
    if (!newFloor && sitsOnRooms(roomsOnLevel(state.rooms, toLevel), made.copies)) notes.push(`Some of the copies stand on top of rooms already on the ${lowerName(toLevel)}: move them where you want them.`)
  } else {
    headline = `Made ${plural(copiesMade, 'copy', 'copies')}${picked.rooms.length > 1 ? ` (${plural(made.copies.length, 'new room', 'new rooms')})` : ''}, ${spread}, side by side ${DIRECTION_WORDS[direction]}.`
    // (each copy is checked against the rooms already on its own floor; the rooms it was copied from only touch it)
    if (made.copies.some((copy) => sitsOnRooms(roomsOnLevel(state.rooms, levelOf(copy)), [copy]))) notes.push('Some of the copies stand on top of rooms that are already there: move them where you want them.')
    if (scope === 'plan' && state.plot) notes.push('The plot (the land boundary) was not copied.')
    const crossed = roomsOutsidePlot(rooms, state.plot).length - roomsOutsidePlot(state.rooms, state.plot).length
    if (state.plot && crossed > 0) notes.push(`${plural(crossed, 'room now stands', 'rooms now stand')} outside the plot.`)
  }
  notes.push(`One undo takes ${made.copies.length === 1 ? 'it' : 'them'} back.`)

  return {
    ok: true,
    message: [headline, ...notes].filter(Boolean).join(' '),
    patch: {
      rooms,
      selectedRoomIds: ids,
      selectedRoomId: ids.length === 1 ? ids[0] : null,
      // a copy on another floor shows that floor, and a row of copies re-frames the plan (and the 3D view) round the bigger house
      ...(toLevel !== null ? { activeLevel: toLevel, revealRoomId: ids[0] } : { layoutVersion: (state.layoutVersion ?? 0) + 1 }),
    },
  }
}
