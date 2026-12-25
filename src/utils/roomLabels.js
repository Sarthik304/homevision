// The name and size written on each room of the 2D plan. This file is the thinking (where a label sits, what
// fits, what is left out at the current zoom); RoomLabels.jsx draws it.
import { getQuadPolygon, quadCornersOf } from '../constants/quad'
import { SCALE } from '../constants/floorPlan'
import { roomPointToHouse } from './sharedWalls'
import { roundDisplayLength } from './units'

export const LABEL_FONT = 12 // screen pixels, whatever the zoom: a label that scaled with the plan would be unreadable zoomed out
export const LABEL_LINE = 15 // pixels from one line to the next
const CHAR_WIDTH = 0.62 * LABEL_FONT // a bold character, a little over its average so that text never spills past the room
const EDGE = 8 // pixels kept clear inside the room, either side

// "12 × 10 ft": short, to fit a small room (to a tenth of the unit; the exact sizes are in the room's own panel)
function sizeText(room, unit) {
  return `${roundDisplayLength(room.width, unit, 1)} × ${roundDisplayLength(room.height, unit, 1)} ${unit}`
}

// the middle of a polygon's area (the plain middle of its box when it has none)
function centroid(points) {
  let twice = 0
  let x = 0
  let y = 0
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]
    const cross = p.x * q.y - q.x * p.y
    twice += cross
    x += (p.x + q.x) * cross
    y += (p.y + q.y) * cross
  })
  if (twice === 0) return { x: points[0].x, y: points[0].y }
  return { x: x / (3 * twice), y: y / (3 * twice) }
}

// the part of the room the text sits in, as a rectangle in the room's own frame (metres from its top-left):
// the whole room for a rectangle; the larger arm for an L (the middle of its box can fall in the notch); the
// middle of the shape for a four-sided room
export function labelBox(room) {
  if (room.shape === 'L') {
    const notchWidth = room.notchWidth ?? 0
    const notchHeight = room.notchHeight ?? 0
    const arm = { x: 0, y: 0, width: Math.max(0, room.width - notchWidth), height: room.height } // down the left
    const base = { x: 0, y: notchHeight, width: room.width, height: Math.max(0, room.height - notchHeight) } // along the bottom
    return arm.width * arm.height >= base.width * base.height ? arm : base
  }
  if (room.shape === 'quad') {
    const points = getQuadPolygon(quadCornersOf(room))
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const width = (Math.max(...xs) - Math.min(...xs)) * 0.7
    const height = (Math.max(...ys) - Math.min(...ys)) * 0.7
    const middle = centroid(points)
    return { x: middle.x - width / 2, y: middle.y - height / 2, width, height }
  }
  return { x: 0, y: 0, width: room.width, height: room.height }
}

// how much room the text has, upright: a room turned a quarter-turn swaps its sides, one turned at any
// other angle only has the square that fits inside it
function uprightSize(box, rotation) {
  const turn = ((rotation % 180) + 180) % 180
  if (turn < 1 || turn > 179) return { width: box.width, height: box.height }
  if (Math.abs(turn - 90) < 1) return { width: box.height, height: box.width }
  const side = Math.min(box.width, box.height) * 0.7
  return { width: side, height: side }
}

// -> { x, y, lines, width } — the middle of the label in house metres, the lines to write and the pixels
// across they take (with a little slack) — or null when nothing fits at this zoom (`zoom` is the plan's scale on screen)
export function roomLabel(room, unit, zoom) {
  const box = labelBox(room)
  const space = uprightSize(box, room.rotation ?? 0)
  const width = space.width * SCALE * zoom - 2 * EDGE
  const height = space.height * SCALE * zoom
  const across = Math.floor(width / CHAR_WIDTH) // characters that fit side to side

  const name = (room.name ?? '').trim()
  const size = sizeText(room, unit)
  const lines = []
  if (name.length > 0 && name.length <= across) lines.push(name)
  else if (name.length > across && across >= 6) lines.push(`${name.slice(0, across - 1).trimEnd()}…`)
  if (size.length <= across) lines.push(size)
  lines.length = Math.max(0, Math.min(lines.length, Math.floor((height - 4) / LABEL_LINE))) // short of height, the name stays and the size goes
  if (lines.length < 1) return null

  const middle = roomPointToHouse(room, box.x + box.width / 2, box.y + box.height / 2)
  return { x: middle.x, y: middle.y, lines, width: Math.max(...lines.map((line) => line.length)) * CHAR_WIDTH + 2 * EDGE }
}
