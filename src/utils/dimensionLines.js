// Dimension lines on the 2D plan: the house's overall width and depth, and the length of each wall of the rooms
// being worked on. This file is the thinking (where things are, which labels fit without running into one another);
// DimensionLines.jsx draws it.
import { getLEdges } from '../constants/lshape'
import { getQuadEdges, quadCornersOf } from '../constants/quad'
import { SCALE } from '../constants/floorPlan'
import { roomPointToHouse } from './sharedWalls'
import { roundDisplayLength } from './units'

export const DIMENSION_GAP = 42 // pixels from the house to its overall dimension lines: clear of a room's rotate handle above it
export const DIMENSION_REACH = DIMENSION_GAP + 14 // how far past the house the lines and their text reach on screen
export const LABEL_HEIGHT = 16 // pixels a wall's length takes up
export const CHAR_WIDTH = 6.8 // pixels per character of it (11px bold, a little over)
const HANDLE_REACH = 5.5 // how far a resize handle on a wall reaches into the room, in plan pixels (so it grows with the zoom)
const MARGIN = 4 // pixels kept between two labels

// the room's outline as edges in its own frame (metres from its top-left), walked clockwise
export function localEdges(room) {
  if (room.shape === 'L') return getLEdges(room.width, room.height, room.notchWidth ?? 0, room.notchHeight ?? 0)
  if (room.shape === 'quad') return getQuadEdges(quadCornersOf(room))
  const { width: w, height: h } = room
  return [
    { from: { x: 0, y: 0 }, to: { x: w, y: 0 } },
    { from: { x: w, y: 0 }, to: { x: w, y: h } },
    { from: { x: w, y: h }, to: { x: 0, y: h } },
    { from: { x: 0, y: h }, to: { x: 0, y: 0 } },
  ]
}

const inside = (polygon, x, y) =>
  polygon.reduce((isIn, p, i) => {
    const q = polygon[(i + 1) % polygon.length]
    return p.y > y !== q.y > y && x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x ? !isIn : isIn
  }, false)

// every wall of a room, in house metres: { length, middle: {x, y}, inward: {x, y} } — `inward` is the unit
// direction from the wall into the room, however the room is shaped or turned
export function wallSegments(room) {
  const edges = localEdges(room)
  const polygon = edges.map((edge) => edge.from)
  const theta = ((room.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  return edges
    .map(({ from, to }) => {
      const dx = to.x - from.x
      const dy = to.y - from.y
      const length = Math.hypot(dx, dy)
      if (length < 1e-6) return null
      const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
      let normal = { x: -dy / length, y: dx / length }
      if (!inside(polygon, middle.x + normal.x * 0.01, middle.y + normal.y * 0.01)) normal = { x: -normal.x, y: -normal.y }
      return {
        length,
        middle: roomPointToHouse(room, middle.x, middle.y),
        inward: { x: normal.x * cos - normal.y * sin, y: normal.x * sin + normal.y * cos },
      }
    })
    .filter(Boolean)
}

// the box round a room, however it is turned, in house metres
export function roomExtent(room) {
  const points = localEdges(room).map((edge) => roomPointToHouse(room, edge.from.x, edge.from.y))
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

// the box round the whole house (null for no rooms)
export function houseExtent(rooms) {
  if (rooms.length === 0) return null
  const extents = rooms.map(roomExtent)
  return {
    left: Math.min(...extents.map((e) => e.left)),
    right: Math.max(...extents.map((e) => e.right)),
    top: Math.min(...extents.map((e) => e.top)),
    bottom: Math.max(...extents.map((e) => e.bottom)),
  }
}

// "12.5 ft": a length, short, in the display unit
export function wallLengthText(meters, unit) {
  return `${roundDisplayLength(meters, unit, 1)} ${unit}`
}

const overlap = (a, b) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 + MARGIN && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + MARGIN

// Which wall lengths to write at this zoom (`zoom` is the plan's scale on screen), longest walls first: -> [{ x, y,
// text, width }] with x, y the middle of the label in house metres. A wall too short on screen for its own length is
// left out, as is any label that would land on one already chosen or on one of the `avoid` boxes (the rooms' own
// labels: { x, y, width, height }, x and y in house metres and the size in pixels).
export function wallLabels(segments, unit, zoom, avoid = []) {
  const toPixels = SCALE * zoom
  const taken = avoid.map((box) => ({ x: box.x * toPixels, y: box.y * toPixels, width: box.width, height: box.height }))
  const chosen = []
  ;[...segments]
    .sort((a, b) => b.length - a.length)
    .forEach((segment) => {
      const text = wallLengthText(segment.length, unit)
      const width = text.length * CHAR_WIDTH + 8
      if (segment.length * toPixels < width + 16) return // the wall is shorter than its own label
      // the label's near edge sits clear of the resize handle in the middle of the wall: in from the wall by the handle's
      // reach plus half the label's own size in that direction
      const inset = Math.max(12, HANDLE_REACH * zoom + 6) + Math.abs(segment.inward.x) * (width / 2) + Math.abs(segment.inward.y) * (LABEL_HEIGHT / 2)
      const x = segment.middle.x * toPixels + segment.inward.x * inset
      const y = segment.middle.y * toPixels + segment.inward.y * inset
      const box = { x, y, width, height: LABEL_HEIGHT }
      if (taken.some((other) => overlap(box, other))) return
      taken.push(box)
      chosen.push({ x: x / toPixels, y: y / toPixels, text, width })
    })
  return chosen
}
