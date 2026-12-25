// "Tidy up": rooms that were meant to sit flush but are a few centimetres off — a gap, a small overlap,
// two tops that don't quite line up — are nudged into place. It happens when a size is typed in, a
// plan is imported or edited by hand. Rooms are only ever moved, never resized, and only by less than
// the tolerance, so a deliberate gap is left alone. Framework-free for unit testing.
import { isPlainRect } from './roomAdjacency'
import { levelOf } from '../constants/levels'

export const TIDY_TOLERANCE = 0.25 // meters
const SETTLE = 1e-4 // coordinates are cleaned to a tenth of a millimetre, removing float noise
const SAME = 1e-9

const clean = (value) => Math.round(value / SETTLE) * SETTLE
const isFlat = (room) => !room.rotation && (isPlainRect(room) || room.shape === 'L') // takes part as a neighbour
const canMove = (room) => !room.rotation && !room.locked && isPlainRect(room) // (a locked room stays where it is)

// the shortest move (within `tolerance`) that lines `from`..`to` up with an edge of a neighbour:
// flush against it (my end to its start, my start to its end) or in line with it (starts, ends)
function bestShift(from, to, neighbours, tolerance) {
  let best = null
  const consider = (delta, rank) => {
    if (Math.abs(delta) > tolerance) return
    if (!best || Math.abs(delta) < Math.abs(best.delta) - SAME || (Math.abs(Math.abs(delta) - Math.abs(best.delta)) <= SAME && rank < best.rank)) best = { delta, rank }
  }
  neighbours.forEach(({ start, end }) => {
    consider(start - to, 0) // flush: my far edge against its near edge
    consider(end - from, 0) // flush: my near edge against its far edge
    consider(start - from, 1) // in line: near edges
    consider(end - to, 1) // in line: far edges
  })
  return best ? best.delta : 0
}

// -> { rooms, movedIds }: the tidied rooms (same objects for those that did not change)
export function tidyRooms(rooms, tolerance = TIDY_TOLERANCE) {
  const placed = []
  const movedIds = []

  const result = rooms.map((room) => {
    if (!isFlat(room)) return room

    // edges first, so two rooms meeting at one line agree on where it is
    const left = clean(room.x)
    const top = clean(room.y)
    let x = left
    let y = top
    const width = clean(room.x + room.width) - left
    const height = clean(room.y + room.height) - top

    if (canMove(room)) {
      // a neighbour counts for sideways moves when it is level with this room (or within the tolerance of it)
      const here = placed.filter((o) => o.level === levelOf(room)) // rooms on other floors are not neighbours
      const beside = here.filter((o) => Math.min(top + height, o.y + o.height) - Math.max(top, o.y) > -tolerance)
      const above = here.filter((o) => Math.min(left + width, o.x + o.width) - Math.max(left, o.x) > -tolerance)
      x = left + bestShift(left, left + width, beside.map((o) => ({ start: o.x, end: o.x + o.width })), tolerance)
      y = top + bestShift(top, top + height, above.map((o) => ({ start: o.y, end: o.y + o.height })), tolerance)
      x = clean(x)
      y = clean(y)
    }

    const same = (a, b) => Math.abs(a - b) < 1e-6
    const unchanged = same(x, room.x) && same(y, room.y) && same(width, room.width) && same(height, room.height)
    const tidied = unchanged ? room : { ...room, x, y, width, height }
    if (!unchanged) movedIds.push(room.id)
    placed.push({ x, y, width, height, level: levelOf(room) })
    return tidied
  })

  return { rooms: result, movedIds }
}
