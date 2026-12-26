// Which stretches of a room's walls are inner walls (they have another room beside them) rather than outer walls (they face
// the outdoors). Framework-free, for testing. A neighbour counts when its wall faces this one flush, the way sharedWalls.js
// finds shared walls, and it is not always a room with a wall there:
//   - a room with walls of its own counts, even where its own wall on that side is switched off (the wall is still between rooms);
//   - an open area (no walls at all) counts as part of the house when rooms surround it (beside three quarters of its edge or more),
//     like a passage, and as outdoors when they do not, like a deck or a garden.
import { sameLevel } from '../constants/levels'
import { SHARED_MIN, SHARED_TOLERANCE, roomWallEdges } from './sharedWalls'

export const ENCLOSED = 0.75 // an open area is indoors once rooms are beside at least this much of its edge (a deck with a room on two sides is not)

// the stretch of `line` (a wall from `a` to `b`, `inward` the unit vector into its room) that `edge` of another room lies flush against and
// faces, as [s0, s1] along the line from `a`, or null
function facedBy({ a, b, inward }, length, edge) {
  if (edge.normal.x * inward.x + edge.normal.y * inward.y > -0.9995) return null // not facing it (about 1.8 degrees off at most)
  const off = (p) => (p.x - a.x) * inward.x + (p.y - a.y) * inward.y
  if (Math.abs(off(edge.a)) > SHARED_TOLERANCE || Math.abs(off(edge.b)) > SHARED_TOLERANCE) return null
  const ux = (b.x - a.x) / length
  const uy = (b.y - a.y) / length
  const along = (p) => (p.x - a.x) * ux + (p.y - a.y) * uy
  const s0 = Math.max(0, Math.min(along(edge.a), along(edge.b)))
  const s1 = Math.min(length, Math.max(along(edge.a), along(edge.b)))
  return s1 - s0 >= SHARED_MIN ? [s0, s1] : null
}

// the stretches, in order and never overlapping, joined where they touch
function joined(stretches) {
  const out = []
  ;[...stretches]
    .sort((p, q) => p[0] - q[0])
    .forEach(([s0, s1]) => {
      const last = out[out.length - 1]
      if (last && s0 <= last[1] + 1e-9) last[1] = Math.max(last[1], s1)
      else out.push([s0, s1])
    })
  return out
}

const hasWalls = (room) => roomWallEdges(room).some((edge) => edge.enabled)

// is this open area (a room with no walls) part of the house: do rooms stand beside at least half of its edge?
function isIndoors(open, rooms) {
  let edge = 0
  let beside = 0
  roomWallEdges(open).forEach((mine) => {
    const length = Math.hypot(mine.b.x - mine.a.x, mine.b.y - mine.a.y)
    edge += length
    const line = { a: mine.a, b: mine.b, inward: mine.normal }
    const found = []
    rooms.forEach((other) => {
      if (other.id === open.id || !sameLevel(other, open)) return
      roomWallEdges(other).forEach((theirs) => {
        const stretch = facedBy(line, length, theirs)
        if (stretch) found.push(stretch)
      })
    })
    beside += joined(found).reduce((sum, [s0, s1]) => sum + (s1 - s0), 0)
  })
  return edge > 0 && beside / edge >= ENCLOSED
}

// -> a function: is this room part of the house, for the rooms on one floor (worked out once for each open area)
export function indoorsOf(rooms) {
  const known = new Map()
  return (room) => {
    if (!known.has(room.id)) known.set(room.id, hasWalls(room) || isIndoors(room, rooms))
    return known.get(room.id)
  }
}

// The inner stretches of a wall: where another room is beside it, as [[s0, s1], …] along the wall from `line.a` (see facedBy),
// in order. `indoors` is what indoorsOf(rooms) gives.
export function innerStretches(room, rooms, line, indoors) {
  const length = Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y)
  if (length < 1e-9) return []
  const found = []
  rooms.forEach((other) => {
    if (other.id === room.id || !sameLevel(other, room) || !indoors(other)) return
    roomWallEdges(other).forEach((edge) => {
      const stretch = facedBy(line, length, edge)
      if (stretch) found.push(stretch)
    })
  })
  return joined(found)
}
