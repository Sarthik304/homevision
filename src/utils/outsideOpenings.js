// Which walls of each room face the outside, and which of its windows and doors are in them, for the hints about light and air
// (daylight.js) and the optional Vastu checks (vastu.js). Framework-free, for testing. Nothing here is saved with the plan: it is
// all worked out from the rooms each time.
//
// A stretch of a wall faces outside when no other room on the same floor stands flush against it (see wallKinds.js, which is
// what the plan's own walls use to tell inner walls from outer ones: a deck or a garden counts as outside, a passage that rooms
// surround does not). A window or door counts as an outside one when at least half of it is in such a stretch.
import { levelOf, roomsOnLevel } from '../constants/levels'
import { localEdges } from './dimensionLines'
import { planAngle } from './compass'
import { roomPointToHouse, roomWallEdges } from './sharedWalls'
import { indoorsOf, innerStretches } from './wallKinds'
import { openingRange } from './wallPlan2d'

export const MIN_WINDOW_WALL = 0.6 // metres: less outside wall than this has no room for a window
const PROBE = 0.3 // metres: how far beyond a door to look for another room on the other side of it
const MOST = 0.5 // an opening is an outside one when at least this share of it is in a stretch that faces outside

// Doors and windows are placed by `offset` (0 to 1) along their wall, counted in the direction the wall is drawn: left to right along a
// plain room's top and bottom walls, top to bottom down its left and right ones, while the walls of an L-shaped or four-sided room all
// run clockwise. roomWallEdges runs clockwise too, so on a plain room the bottom and left walls are the ones that run the other way
// round (outsideOpenings.test.js checks this against the walls wallGeometry.js builds).
const runsBackwards = (room, key) => room.shape !== 'L' && room.shape !== 'quad' && (key === 'bottom' || key === 'left')

// the stretches of [0, length] not in `taken` (sorted, not overlapping)
function leftOver(length, taken) {
  const out = []
  let cursor = 0
  taken.forEach(([s0, s1]) => {
    if (s0 - cursor > 1e-9) out.push([cursor, s0])
    cursor = Math.max(cursor, s1)
  })
  if (length - cursor > 1e-9) out.push([cursor, length])
  return out
}

const overlap = ([a0, a1], [b0, b1]) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))

// a room's outline in house metres
export const outlineOf = (room) => localEdges(room).map((edge) => roomPointToHouse(room, edge.from.x, edge.from.y))

function pointInside(polygon, x, y) {
  let inside = false
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length]
    if (p.y > y !== q.y > y && x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x) inside = !inside
  })
  return inside
}

// -> Map(room id -> { walls, windows, doors })
//   walls:   [{ key, enabled, length, angle, outer, outerLength }] every wall of the room: `angle` is the way it faces (degrees
//            clockwise from the top of the plan, away from the room), `outer` the stretches of it facing outside, from the
//            wall's start (as roomWallEdges runs it), `outerLength` their total
//   windows: [{ item, wall, angle, width, height, at }] its windows in an outside stretch of a wall that is switched on: `at` is
//            where the middle of the opening is (house metres) and `width` how wide it is (kept to its wall)
//   doors:   [{ item, wall, angle, width, beyond, at }] likewise for doors; `beyond` is 'room' when another room (a deck, a
//            balcony) is on the far side of the door, 'ground' when there is nothing
export function outsideOf(rooms) {
  const found = new Map()
  new Set(rooms.map(levelOf)).forEach((level) => {
    const onLevel = roomsOnLevel(rooms, level)
    const indoors = indoorsOf(onLevel)
    const outlines = new Map(onLevel.map((room) => [room.id, outlineOf(room)]))
    onLevel.forEach((room) => {
      const edges = roomWallEdges(room)
      const walls = edges.map((edge) => {
        const length = Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y)
        const inner = innerStretches(room, onLevel, { a: edge.a, b: edge.b, inward: edge.normal }, indoors)
        const outer = leftOver(length, inner)
        return {
          key: edge.key,
          enabled: edge.enabled,
          length,
          angle: planAngle(-edge.normal.x, -edge.normal.y),
          outer,
          outerLength: outer.reduce((sum, [s0, s1]) => sum + (s1 - s0), 0),
        }
      })

      // where an opening is on its wall, the share of it that faces outside and the point in the middle of it
      const place = (item) => {
        const wall = walls.find((w) => w.key === item.wall)
        if (!wall || !wall.enabled || !(item.width > 0) || !Number.isFinite(item.offset)) return null
        const [start, end] = openingRange(wall.length, item)
        const [s0, s1] = runsBackwards(room, wall.key) ? [wall.length - end, wall.length - start] : [start, end]
        if (s1 - s0 < 1e-9) return null
        const outside = wall.outer.reduce((sum, stretch) => sum + overlap(stretch, [s0, s1]), 0) / (s1 - s0)
        if (outside < MOST) return null
        const { a, b } = edges.find((edge) => edge.key === wall.key)
        const middle = (s0 + s1) / 2 / wall.length
        return { wall, width: s1 - s0, at: { x: a.x + (b.x - a.x) * middle, y: a.y + (b.y - a.y) * middle } }
      }

      const windows = []
      ;(room.windows ?? []).forEach((item) => {
        const where = place(item)
        if (where) windows.push({ item, wall: where.wall.key, angle: where.wall.angle, width: where.width, height: item.height, at: where.at })
      })
      const doors = []
      ;(room.doors ?? []).forEach((item) => {
        const where = place(item)
        if (!where) return
        const { normal } = edges.find((edge) => edge.key === where.wall.key)
        const out = { x: -normal.x, y: -normal.y }
        const x = where.at.x + out.x * PROBE
        const y = where.at.y + out.y * PROBE
        const beyond = onLevel.some((other) => other.id !== room.id && pointInside(outlines.get(other.id), x, y)) ? 'room' : 'ground'
        doors.push({ item, wall: where.wall.key, angle: where.wall.angle, width: where.width, beyond, at: where.at })
      })
      found.set(room.id, { walls, windows, doors })
    })
  })
  return found
}
