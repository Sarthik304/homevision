// How much floor a plan has, said three ways, per floor and for the whole home:
//   rooms added up — each room's width × depth as drawn, from the middle of one wall to the middle of the next
//                    (what the room labels and the printed table show)
//   carpet area    — the floor you can walk on: inside the walls, so without the masonry (boundary walls and the
//                    partition walls drawn inside a room)
//   built-up area  — carpet plus all the masonry, out to the outer face of the outside walls
// The walls are the ones the plan draws (see wallPlan.js), as thick as the plan says (wallThickness.js): thicker walls take
// more of the floor, so they lower the carpet area and raise the built-up one. These agree with the picture. Doors and windows are
// not taken out of the walls; open areas (no walls) count in all three. This file is the sums; AreaSummary.jsx shows them.
import { getQuadPolygon, quadCornersOf } from '../constants/quad'
import { levelCount, roomsOnLevel } from '../constants/levels'
import { getWallPlan, isPlannable } from './wallPlan'
import { outerThickness, partitionThickness } from './wallThickness'
import { wallMasonryRects } from './wallPlan2d'
import { localEdges } from './dimensionLines'
import { toDisplayLength } from './units'

export const AREA_UNIT = { m: 'm²', yd: 'yd²', ft: 'sq ft', in: 'sq in' }

// floor area in square metres: a rectangle, an L (the rectangle less its notch), or a quad (shoelace)
export function roomArea(room) {
  if (room.shape === 'L') return Math.max(0, room.width * room.height - (room.notchWidth ?? 0) * (room.notchHeight ?? 0))
  if (room.shape === 'quad') {
    const points = getQuadPolygon(quadCornersOf(room))
    const twice = points.reduce((sum, p, i) => {
      const q = points[(i + 1) % points.length]
      return sum + (p.x * q.y - q.x * p.y)
    }, 0)
    return Math.abs(twice) / 2
  }
  return room.width * room.height
}

// the room as one or two upright rectangles in house metres (a plain or L-shaped room that is not turned)
function footprint(room) {
  const { x, y, width: w, height: h } = room
  if (room.shape !== 'L') return [{ x, y, w, h }]
  const nw = Math.min(room.notchWidth ?? 0, w)
  const nh = Math.min(room.notchHeight ?? 0, h)
  return [
    { x, y, w: w - nw, h }, // down the left
    { x: x + w - nw, y: y + nh, w: nw, h: h - nh }, // along the bottom, under the notch
  ].filter((r) => r.w > 1e-9 && r.h > 1e-9)
}

const rectArea = (r) => r.w * r.h
const overlapArea = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

// the same polygon moved in (or out) by `h` all round: [inner area, outer area]. For a corner turning by `phi` the
// moved outline gains or loses h²·tan(phi / 2) (positive for a corner that points out, negative for one that dips in).
function offsetAreas(points, h) {
  let twice = 0
  let perimeter = 0
  let corners = 0
  const n = points.length
  points.forEach((p, i) => {
    const q = points[(i + 1) % n]
    twice += p.x * q.y - q.x * p.y
    perimeter += Math.hypot(q.x - p.x, q.y - p.y)
  })
  const sign = twice >= 0 ? 1 : -1
  points.forEach((p, i) => {
    const before = points[(i + n - 1) % n]
    const after = points[(i + 1) % n]
    const a = { x: p.x - before.x, y: p.y - before.y }
    const b = { x: after.x - p.x, y: after.y - p.y }
    corners += sign * Math.tan(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) / 2)
  })
  const area = Math.abs(twice) / 2
  return [Math.max(0, area - perimeter * h + h * h * corners), area + perimeter * h + h * h * corners]
}

const interiorWallArea = (room) =>
  (room.interiorWalls ?? []).reduce((sum, wall) => sum + Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) * partitionThickness(wall), 0)

// -> { carpet, builtUp, roomsTotal, rooms: [{ id, name, area, carpet }] } in square metres, for the rooms of ONE floor.
// `plan` is the walls of the whole house (what getWallPlan(rooms) gives), when the caller already has it.
export function floorAreas(rooms, plan = getWallPlan(rooms)) {
  const planned = rooms.filter(isPlannable)
  const wallRects = planned.flatMap((room) => (plan.get(room.id) ?? []).flatMap((def) => wallMasonryRects(room, def).map((r) => ({ ...r, x: r.x + room.x, y: r.y + room.y }))))
  let masonry = wallRects.reduce((sum, r) => sum + rectArea(r), 0)

  const perRoom = rooms.map((room) => {
    const area = roomArea(room)
    const partitions = interiorWallArea(room)
    let carpet
    if (isPlannable(room)) {
      const floor = footprint(room)
      const covered = floor.reduce((sum, part) => sum + wallRects.reduce((inside, wall) => inside + overlapArea(part, wall), 0), 0)
      carpet = area - covered
    } else {
      // a turned or four-sided room is not part of the wall plan: its walls are taken as one even thickness all round
      // (none at all when every wall is switched off), half of it inside the outline and half outside
      const walled = Object.values(room.walls ?? { on: true }).some(Boolean)
      const half = (walled ? outerThickness(room) : 0) / 2
      const [inner, outer] = offsetAreas(localEdges(room).map((edge) => edge.from), half)
      carpet = inner
      masonry += outer - inner
    }
    return { id: room.id, name: room.name, area, carpet: Math.max(0, carpet - partitions), partitions }
  })

  const partitions = perRoom.reduce((sum, r) => sum + r.partitions, 0)
  const carpet = perRoom.reduce((sum, r) => sum + r.carpet, 0)
  return {
    carpet,
    builtUp: carpet + masonry + partitions,
    roomsTotal: perRoom.reduce((sum, r) => sum + r.area, 0),
    rooms: perRoom.map(({ id, name, area, carpet: roomCarpet }) => ({ id, name, area, carpet: roomCarpet })),
  }
}

// -> { carpet, builtUp, roomsTotal, floors: [{ level, carpet, builtUp, roomsTotal, rooms }] } for every floor
export function houseAreas(rooms) {
  const plan = getWallPlan(rooms)
  const floors = Array.from({ length: levelCount(rooms) }, (_, level) => ({ level, ...floorAreas(roomsOnLevel(rooms, level), plan) }))
  const total = (key) => floors.reduce((sum, floor) => sum + floor[key], 0)
  return { carpet: total('carpet'), builtUp: total('builtUp'), roomsTotal: total('roomsTotal'), floors }
}

// "881 sq ft", "81.9 m²": a figure for people, rounded to what a floor area is good for
export function areaText(squareMeters, unit) {
  const side = toDisplayLength(1, unit)
  const value = squareMeters * side * side
  const shown = unit === 'm' ? value.toFixed(1) : Math.round(value).toLocaleString('en-US')
  return `${shown} ${AREA_UNIT[unit] ?? unit}`
}
