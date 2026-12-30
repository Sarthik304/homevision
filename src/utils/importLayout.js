// Turns the AI-detected {name, x, y, width, height} rooms (from api/analyze-layout) into full
// HomeVision room objects — framework-free so the sanitization can be unit-tested without a DOM.
import { nextId } from './id'
import { MIN_ROOM_SIZE } from '../constants/floorPlan'

const DEFAULT_WALLS = { top: true, bottom: true, left: true, right: true }
const NO_WALLS = { top: false, bottom: false, left: false, right: false }

// cycles so imported rooms get visibly distinct floors without depending on the model for color
const FLOOR_PALETTE = ['#c8a882', '#a0aec0', '#b8cfa0', '#d8a6a0', '#a6c4d8', '#cbb8e0', '#e0c68a', '#9fd0c4']

// the model's per-room coordinates are estimated from a photo, not measured — rooms meant to be
// adjacent often end up a little apart. Close gaps up to this size (meters) between rooms that
// overlap enough along their shared edge to clearly be neighbors, not unrelated nearby rooms.
const GAP_SNAP_TOLERANCE = 0.5
const MIN_SHARED_EDGE_FRACTION = 0.3

function toFiniteNumber(value, fallback) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function overlapLength(aStart, aEnd, bStart, bEnd) {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart))
}

// whether two rooms overlap along a side by enough of the shorter one to clearly be neighbours
function sharesEdge(aStart, aLength, bStart, bLength) {
  const span = Math.min(aLength, bLength)
  return span > 0 && overlapLength(aStart, aStart + aLength, bStart, bStart + bLength) / span >= MIN_SHARED_EDGE_FRACTION
}

const OVERLAP_RESOLVE_ITERATIONS = 8

// the model sometimes places a room (often a hallway) so it genuinely overlaps its neighbors —
// push overlapping pairs apart along whichever axis needs the smaller move, splitting the move
// evenly between the two. Repeats a few times since separating one pair can create a new overlap
// with a third room; a handful of passes is enough to converge for the small room counts this
// endpoint ever returns.
function resolveOverlaps(rooms) {
  const working = rooms.map((room) => ({ ...room }))

  for (let iteration = 0; iteration < OVERLAP_RESOLVE_ITERATIONS; iteration++) {
    let foundOverlap = false

    for (let i = 0; i < working.length; i++) {
      for (let j = i + 1; j < working.length; j++) {
        const a = working[i]
        const b = working[j]
        const overlapX = overlapLength(a.x, a.x + a.width, b.x, b.x + b.width)
        const overlapY = overlapLength(a.y, a.y + a.height, b.y, b.y + b.height)
        if (overlapX <= 0 || overlapY <= 0) continue

        foundOverlap = true
        const [axis, overlap] = overlapX < overlapY ? ['x', overlapX] : ['y', overlapY]
        const push = (overlap / 2) * (a[axis] <= b[axis] ? 1 : -1)
        a[axis] -= push
        b[axis] += push
      }
    }

    if (!foundOverlap) break
  }

  return working
}

// nudges each room toward any neighbor it's almost touching, closing small gaps left by the
// model's imprecise coordinate estimates. Only ever moves a room (never resizes it), and only by
// small, capped amounts, so labeled dimensions are preserved.
//
// Processes rooms in order, mutating a shared working copy: once a room has been snapped, later
// rooms see its final position, so a gap between two rooms only ever gets closed once — closing it
// from both sides independently would double-count the gap and push the pair into an overlap.
function snapAdjacentRooms(rooms) {
  const working = rooms.map((room) => ({ ...room }))

  for (let i = 0; i < working.length; i++) {
    const room = working[i]
    let dx = 0
    let dy = 0
    let bestGap = GAP_SNAP_TOLERANCE

    for (let j = 0; j < working.length; j++) {
      if (j === i) continue
      const other = working[j]

      // when they share enough of a side, the gap from there to its neighbour: [gap, dx, dy] for right, left, below, above
      const gaps = []
      if (sharesEdge(room.y, room.height, other.y, other.height)) gaps.push([other.x - (room.x + room.width), 1, 0], [room.x - (other.x + other.width), -1, 0])
      if (sharesEdge(room.x, room.width, other.x, other.width)) gaps.push([other.y - (room.y + room.height), 0, 1], [room.y - (other.y + other.height), 0, -1])
      gaps.forEach(([gap, toX, toY]) => {
        if (gap > 0 && gap < bestGap) {
          bestGap = gap
          dx = gap * toX
          dy = gap * toY
        }
      })
    }

    room.x += dx
    room.y += dy
  }

  return working
}

// builds one store-ready room from one AI-detected room, clamping anything nonsensical (missing
// fields, non-finite or too-small dimensions) so a bad model response can't break rendering
function toHouseRoom(rawRoom, index) {
  const width = Math.max(MIN_ROOM_SIZE, toFiniteNumber(rawRoom?.width, 3))
  const height = Math.max(MIN_ROOM_SIZE, toFiniteNumber(rawRoom?.height, 3))
  const name = typeof rawRoom?.name === 'string' && rawRoom.name.trim() ? rawRoom.name.trim().slice(0, 40) : `Room ${index + 1}`

  return {
    id: nextId(),
    name,
    x: toFiniteNumber(rawRoom?.x, 0),
    y: toFiniteNumber(rawRoom?.y, 0),
    width,
    height,
    wallColor: '#ffffff',
    floorColor: FLOOR_PALETTE[index % FLOOR_PALETTE.length],
    walls: rawRoom?.hasWalls === false ? { ...NO_WALLS } : { ...DEFAULT_WALLS },
    wallColors: {},
    doors: [],
    windows: [],
    pictures: [],
    interiorWalls: [],
    furniture: [],
  }
}

// { rooms: [...] } (as returned by /api/analyze-layout) -> rooms ready for useHouseStore.loadRooms
export function importedLayoutToHouseRooms(layout) {
  const rawRooms = Array.isArray(layout?.rooms) ? layout.rooms : []
  const rooms = rawRooms.map((room, i) => toHouseRoom(room, i))
  return snapAdjacentRooms(resolveOverlaps(rooms))
}
