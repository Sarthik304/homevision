// A few gentle suggestions about how a room is laid out, from simple rules of thumb: a bed with no room to walk round it, a wardrobe whose
// doors cannot open, a room with nothing in it, a tiny room, something tall in front of a window. They are suggestions for the person to
// weigh up, never verdicts, and nothing is changed by them. (A piece in the way of a door has its own warning: see utils/clearance.js.)
// Rooms of a shape the geometry rules cannot read (a four-sided room) only get the ones that need no geometry. Framework-free, for testing.

import { areaText, roomArea } from './areas'
import { furnishingOf } from './autoFurnish'
import { freeAhead, overlaps, roomSpace } from './roomSpace'
import { roomUseOf } from './roomUse'
import { roundDisplayLength } from './units'

const REACH = 0.6 // metres: the room to leave beside a bed, and in front of a wardrobe for its doors
const SLACK = 0.01 // metres: a hair under that (a centimetre) still counts as the room asked for
const BEDS = ['bed', 'lego-bed', 'single-bed', 'double-bed', 'king-bed', 'bunk-bed'] // (the beds of the catalogue, old and newer: Auto-furnish puts in the newer ones)

// "60 cm", "2 ft": a length said roughly, the way a suggestion would say it
export function roughLength(metres, unit) {
  if (unit === 'm') return metres < 1 ? `${Math.round(metres * 100)} cm` : `${roundDisplayLength(metres, 'm', 1)} m`
  const value = roundDisplayLength(metres, unit, unit === 'in' ? 0 : 1)
  return `${value} ${unit}`
}

// what a room of each use needs before it counts as furnished, and what to call it
const NEEDS = {
  bedroom: { types: BEDS, what: 'a bed and a wardrobe', one: 'bed' },
  living: { types: ['sofa', 'lego-sofa', 'corner-sofa'], what: 'a sofa and a TV unit', one: 'sofa' },
  dining: { types: ['table', 'large-dining-table', 'round-dining-table'], what: 'a table and chairs', one: 'table' },
  kitchen: { types: ['kitchen-counter', 'sink-unit', 'cooker', 'base-cabinet', 'kitchen-island'], what: 'a counter and a fridge', one: 'kitchen counter' },
  bathroom: { types: ['toilet'], what: 'a toilet and a wash basin', one: 'toilet' },
  study: { types: ['table', 'desk', 'corner-desk'], what: 'a desk and a chair', one: 'desk' },
  pooja: { types: ['pooja-unit'], what: 'a pooja unit', one: 'pooja unit' },
}

const NOUN = { bedroom: 'A bedroom', living: 'A living room', dining: 'A dining room', kitchen: 'A kitchen', bathroom: 'A bathroom', study: 'A study', pooja: 'A pooja room' }
// how small a room of each use is before it is worth saying so: [floor area in square metres, shortest side in metres]
const SMALL = { bedroom: [7, 2.4], living: [9, 2.4], dining: [5, 2], kitchen: [4, 1.5], bathroom: [1.4, 0.9], study: [4, 1.5] }

// how it is turned on the plan if it is square to the walls (0, 90, 180 or 270), else null
function quarter(item) {
  const turn = (((item.rotation ?? 0) % 360) + 360) % 360
  return [0, 90, 180, 270].find((q) => Math.abs(turn - q) < 0.5) ?? null
}

// a piece's own box in the room's frame, as the space measured it
const entryOf = (space, item) => space.existing.find((e) => e.id === item.id) ?? null

// -> [{ code, text, pieceId? }]
export function layoutSuggestions(room, unit = 'ft') {
  const out = []
  const use = roomUseOf(room)
  const space = roomSpace(room)
  const name = room.name || 'This room'
  const furnished = furnishingOf(room)
  const supported = Boolean(space) && room.locked !== true
  const named = use !== null && use !== 'service' && use !== 'outdoor'
  const need = NEEDS[use]

  // 1. nothing in a room that is meant for something
  if (need && furnished.length === 0) {
    const how = supported ? 'Auto-furnish can suggest a set.' : 'You can add them from the list below.'
    out.push({ code: 'empty', text: `${name} has no furniture yet. ${NOUN[use]} usually has ${need.what}. ${how}` })
  } else if (need && furnished.length > 0 && !furnished.some((item) => need.types.includes(item.type))) {
    out.push({ code: 'missing', text: `There is no ${need.one} in ${name} yet. You might want to add one from the list below.` })
  }

  // 2. a room that may feel tight for what it is for
  if (named && SMALL[use]) {
    const area = roomArea(room)
    const [smallArea, smallSide] = SMALL[use]
    const side = (room.shape ?? 'rect') === 'rect' ? Math.min(room.width, room.height) : Infinity // (the shortest side of an L or a four-sided room is not the box round it)
    if (area < smallArea || side < smallSide) {
      out.push({ code: 'small', text: `${name} is on the small side for ${NOUN[use].toLowerCase()} (${areaText(area, unit)}). It can still be furnished, but it may feel tight: smaller pieces, or fewer of them, leave more room to move.` })
    }
  }

  if (!space) return out

  // 3. a bed that is hard to get into or walk round
  furnished.forEach((item) => {
    const entry = entryOf(space, item)
    const turn = quarter(item)
    if (!entry || turn === null || !BEDS.includes(item.type)) return
    const longSides = turn === 0 || turn === 180 ? ['left', 'right'] : ['top', 'bottom'] // (a bed is longer than it is wide)
    const endSides = turn === 0 || turn === 180 ? ['top', 'bottom'] : ['left', 'right']
    const bare = { ...space, existing: [] } // (what stands in the room is passed in below, less the bed itself and its bedside tables)
    const others = space.existing.filter((e) => e !== entry && !(Math.max(e.box.x1 - e.box.x0, e.box.y1 - e.box.y0) <= 0.6 && e.top - e.bottom <= 0.65)) // (a bedside table does not stop you walking along a bed)
    const open = (side) => freeAhead(bare, entry.box, side, others, REACH) >= REACH - SLACK
    const free = longSides.filter(open)
    const bed = item.label || 'bed'
    if (free.length === 0) {
      out.push({ code: 'bed-access', pieceId: item.id, text: `There looks to be less than ${roughLength(REACH, unit)} beside the ${bed} on either side, so getting in and out of bed may be awkward. Leaving about ${roughLength(REACH, unit)} on at least one side would help.` })
    } else if (free.length + endSides.filter(open).length < 2) {
      out.push({ code: 'bed-round', pieceId: item.id, text: `You can only get at one side of the ${bed}. If you can, leaving about ${roughLength(REACH, unit)} at its foot or on its other side makes it easier to make the bed and walk round it.` })
    }
  })

  // 4. a wardrobe whose doors have no room to open
  furnished.forEach((item) => {
    const entry = entryOf(space, item)
    const turn = quarter(item)
    if (!entry || turn === null || item.type !== 'wardrobe') return
    // its doors are on one of its two long sides: the more open of them is the one it is meant to be used from
    const faces = entry.box.x1 - entry.box.x0 >= entry.box.y1 - entry.box.y0 ? ['top', 'bottom'] : ['left', 'right']
    const roomLeft = Math.max(...faces.map((side) => freeAhead(space, entry.box, side, [], REACH)))
    if (roomLeft < REACH - SLACK) {
      out.push({ code: 'wardrobe-doors', pieceId: item.id, text: `The ${item.label || 'wardrobe'} has about ${roughLength(Math.round(roomLeft * 20) / 20, unit)} of room in front of it, and a wardrobe's doors need about ${roughLength(REACH, unit)} to open. Moving it, or turning it, would help.` })
    }
  })

  // 5. something tall in front of a window
  furnished.forEach((item) => {
    const entry = entryOf(space, item)
    if (!entry || !entry.floor || entry.figure) return
    if (space.windows.some((w) => entry.top > w.sill + 0.005 && overlaps(entry.box, w.rect))) {
      out.push({ code: 'window-blocked', pieceId: item.id, text: `The ${item.label || 'piece'} stands in front of a window, so it hides some of the light and air. A lower piece there, or a different spot for this one, would let the window work.` })
    }
  })

  return out
}
