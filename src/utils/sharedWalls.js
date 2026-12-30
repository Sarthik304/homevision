// Where the walls of a room that isn't planned with its neighbours (a four-sided room, or any room that is
// rotated — see wallPlan.js) lie flush against another room's wall, so the two can share one wall instead of
// standing side by side as a double-thick one. Framework-free, for testing.
//   - against a plain room (planned): its wall is a strip centred on the line between the rooms and already
//     covers both sides, so this room builds nothing there;
//   - against another room like itself: each builds half, the half on its own side, in its own colour.
import { getLEdges } from '../constants/lshape'
import { getQuadEdges, quadCornersOf } from '../constants/quad'
import { sameLevel } from '../constants/levels'
import { isPlannable } from './plannable'
import { outerThickness, sharedThickness } from './wallThickness'

export const SHARED_TOLERANCE = 0.05 // metres: how far apart two walls can be and still count as one
export const SHARED_MIN = 0.05 // metres: a shorter stretch than this is a corner touching, not a shared wall
const DEFAULT_WALLS = { top: true, bottom: true, left: true, right: true }
const EPS = 1e-9

// a point in a room's own frame (from its top-left) -> house coordinates, turned about the room's centre
// by its rotation (degrees, clockwise on the plan) the way the 3D view and the plan both turn it
export function roomPointToHouse(room, x, y) {
  const theta = ((room.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const lx = x - room.width / 2
  const ly = y - room.height / 2
  return { x: room.x + room.width / 2 + lx * cos - ly * sin, y: room.y + room.height / 2 + lx * sin + ly * cos }
}

// the other way: a point in house coordinates -> the room's own frame (from its top-left, undoing its turn)
export function roomPointFromHouse(room, x, y) {
  const theta = ((room.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const dx = x - (room.x + room.width / 2)
  const dy = y - (room.y + room.height / 2)
  return { x: room.width / 2 + dx * cos + dy * sin, y: room.height / 2 - dx * sin + dy * cos }
}

// a direction in a room's own frame -> the same direction in house coordinates (turned by the room's rotation)
export function roomVectorToHouse(room, x, y) {
  const theta = ((room.rotation ?? 0) * Math.PI) / 180
  return { x: x * Math.cos(theta) - y * Math.sin(theta), y: x * Math.sin(theta) + y * Math.cos(theta) }
}

// a room's walls as straight edges in house coordinates, each with the unit normal that points into the room
// and whether the wall is switched on: [{ key, a, b, normal, enabled }]
export function roomWallEdges(room) {
  const { width, height } = room
  const local =
    room.shape === 'L'
      ? getLEdges(width, height, room.notchWidth, room.notchHeight)
      : room.shape === 'quad'
        ? getQuadEdges(quadCornersOf(room))
        : [
            { key: 'top', from: { x: 0, y: 0 }, to: { x: width, y: 0 } },
            { key: 'right', from: { x: width, y: 0 }, to: { x: width, y: height } },
            { key: 'bottom', from: { x: width, y: height }, to: { x: 0, y: height } },
            { key: 'left', from: { x: 0, y: height }, to: { x: 0, y: 0 } },
          ]
  const walls = room.walls ?? DEFAULT_WALLS
  return local.flatMap(({ key, from, to }) => {
    const a = roomPointToHouse(room, from.x, from.y)
    const b = roomPointToHouse(room, to.x, to.y)
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length < EPS) return []
    // the edges run clockwise on the plan, so the room is on their right-hand side (y grows downward)
    return [{ key, a, b, normal: { x: -(b.y - a.y) / length, y: (b.x - a.x) / length }, enabled: Boolean(walls[key]) }]
  })
}

// the stretch of `line` (a wall from `a` to `b`, `inward` the unit vector into its room) that `edge` of another room lies flush against and
// faces, as [s0, s1] along the line from `a`, or null
export function facedBy({ a, b, inward }, length, edge) {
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

// Which stretches of a wall are shared with a neighbouring room. `line` is the wall's outer face where it
// follows the room's outline, in house coordinates, running from `a` (s = 0) to `b`, with `inward` the unit
// vector pointing into this room. Returns [{ s0, s1, planned, thickness }], in order along the wall and never
// overlapping, where `planned` says the neighbour is a plain room (see the top of this file) and `thickness`
// is how thick the neighbour's walls are.
export function sharedStretches(room, rooms, line) {
  const length = Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y)
  if (length < EPS) return []
  const found = []
  rooms.forEach((other) => {
    if (other.id === room.id || !sameLevel(other, room)) return
    roomWallEdges(other).forEach((edge) => {
      if (!edge.enabled) return // no wall on their side: this room's wall stands alone
      const stretch = facedBy(line, length, edge)
      if (stretch) found.push({ s0: stretch[0], s1: stretch[1], planned: isPlannable(other), thickness: isPlannable(other) ? sharedThickness(other) : outerThickness(other) })
    })
  })
  // in order, with no overlaps (two neighbours can't both be beside the same stretch, but rounding can make them touch)
  const ordered = found.sort((p, q) => p.s0 - q.s0)
  const out = []
  ordered.forEach((stretch) => {
    const last = out[out.length - 1]
    const s0 = last ? Math.max(stretch.s0, last.s1) : stretch.s0
    if (stretch.s1 - s0 < EPS) return
    if (last && last.planned === stretch.planned && s0 - last.s1 < EPS) last.s1 = stretch.s1
    else out.push({ ...stretch, s0 })
  })
  return out
}
