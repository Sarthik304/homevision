// Which room's floor is on top where rooms overlap.
//
// Rooms are meant to sit side by side, but nothing stops a person putting a carpeted room over part of a wooden one, or a closet inside a
// bedroom. Two floors at exactly the same height flicker where they overlap (the graphics card cannot tell which is in front), so the later
// room in the list, the one the plan draws on top, is stood a few millimetres above every room it overlaps. Rooms that only touch are not
// overlapping, and stay level.

import { levelOf } from '../constants/levels'
import { getLPolygon } from '../constants/lshape'
import { getQuadPolygon, quadCornersOf } from '../constants/quad'
import { rotateAround } from './roomGeometry'

export const FLOOR_STEP = 0.003 // metres each room in a stack stands above the one under it
export const MAX_STEPS = 10 // (a stack never gets taller than this many steps: three centimetres)
const MIN_DEPTH = 0.0005 // metres: rooms that overlap by less than this only touch

// a room's floor as convex polygons in the plan's metres (an L is two rectangles, a four-sided room is cut along its better diagonal)
export function floorPieces(room) {
  const { width, height } = room
  let local
  if (room.shape === 'L') {
    const nw = Math.min(room.notchWidth ?? 0, width)
    const nh = Math.min(room.notchHeight ?? 0, height)
    local = [
      [{ x: 0, y: 0 }, { x: width - nw, y: 0 }, { x: width - nw, y: height }, { x: 0, y: height }],
      [{ x: width - nw, y: nh }, { x: width, y: nh }, { x: width, y: height }, { x: width - nw, y: height }],
    ].filter((piece) => Math.abs(area(piece)) > 1e-9)
    if (local.length === 0) local = [getLPolygon(width, height, room.notchWidth ?? 0, room.notchHeight ?? 0)]
  } else if (room.shape === 'quad') {
    const [a, b, c, d] = getQuadPolygon(quadCornersOf(room))
    const whole = [a, b, c, d]
    // one diagonal stays inside a four-sided shape even when it has a dent: use the one that gives two triangles of the same turn
    const turns = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x))
    local = turns(a, b, c) === turns(a, c, d) && turns(a, b, d) === turns(b, c, d) ? [whole] : [[a, b, d], [b, c, d]]
  } else {
    local = [[{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]]
  }
  const cx = room.x + width / 2
  const cy = room.y + height / 2
  const turn = room.rotation ?? 0
  return local.map((piece) => piece.map((p) => rotateAround(room.x + p.x, room.y + p.y, cx, cy, turn)))
}

function area(points) {
  return points.reduce((sum, p, i) => sum + (p.x * points[(i + 1) % points.length].y - points[(i + 1) % points.length].x * p.y), 0) / 2
}

// how deep two convex polygons run into each other (0 when they are apart or only touch): the least overlap of their shadows along any edge's normal
function depthOf(a, b) {
  let least = Infinity
  for (const polygon of [a, b]) {
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i]
      const q = polygon[(i + 1) % polygon.length]
      const nx = q.y - p.y
      const ny = p.x - q.x
      const length = Math.hypot(nx, ny)
      if (length < 1e-12) continue
      const span = (points) => {
        let lo = Infinity
        let hi = -Infinity
        for (const point of points) {
          const v = (point.x * nx + point.y * ny) / length
          lo = Math.min(lo, v)
          hi = Math.max(hi, v)
        }
        return [lo, hi]
      }
      const [aLo, aHi] = span(a)
      const [bLo, bHi] = span(b)
      const overlap = Math.min(aHi, bHi) - Math.max(aLo, bLo)
      if (overlap <= MIN_DEPTH) return 0
      least = Math.min(least, overlap)
    }
  }
  return least === Infinity ? 0 : least
}

export const roomsOverlap = (a, b) => floorPieces(a).some((pa) => floorPieces(b).some((pb) => depthOf(pa, pb) > MIN_DEPTH))

// -> Map of room id -> metres to stand that room's floor above its level (0 for a room that overlaps nothing before it)
export function floorLifts(rooms) {
  const lifts = new Map()
  const steps = new Map()
  const pieces = new Map(rooms.map((room) => [room.id, floorPieces(room)]))
  rooms.forEach((room, index) => {
    let step = 0
    for (let earlier = 0; earlier < index; earlier++) {
      const other = rooms[earlier]
      if (levelOf(other) !== levelOf(room)) continue
      const clash = pieces.get(room.id).some((pa) => pieces.get(other.id).some((pb) => depthOf(pa, pb) > MIN_DEPTH))
      if (clash) step = Math.max(step, steps.get(other.id) + 1)
    }
    steps.set(room.id, step)
    lifts.set(room.id, Math.min(step, MAX_STEPS) * FLOOR_STEP)
  })
  return lifts
}
