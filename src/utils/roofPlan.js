// Where the roof goes, on the plan (metres, house coordinates: x across, y down; the 3D view's z is the plan's y).
//
// Each floor of the house has a roof over its rooms, except where another room stands above (that room's floor is the roof
// there) and where a stair comes up through it. So a house whose upper floor is smaller than the one below has a roof, which
// the 3D view can draw as a terrace, over the part of the lower floor left open to the sky.
//
// What comes out, one entry for each floor that has any roof: `pieces` are the roof's slab as convex polygons (a list of
// [x, y] points, anticlockwise) that together cover exactly the roof, and `parapets` are the edge wall as quads along the
// outside of the roof, each with the colour of the room it stands on. The plan is the same for every look of the roof;
// utils/roofGeometry.js turns it into 3D shapes.
//
// How: a room's roof is its outline grown by half a wall (the walls stand on the outline, half in and half out, and the roof
// has to cover their tops). The rooms above, and the openings of stairs, are taken away from it piece by piece: every room
// is first cut into convex pieces, and taking a convex piece away from a convex piece is a few straight cuts. The edge wall
// follows the outline of everything one floor covers (see outlineUnion.js), without the stretches that run under a room above.
import { ShapeUtils, Vector2 } from 'three'
import { getLPolygon } from '../constants/lshape'
import { getQuadPolygon, quadCornersOf } from '../constants/quad'
import { levelOf } from '../constants/levels'
import { PARAPET_THICKNESS } from '../constants/roof'
import { mergedOutlines } from './outlineUnion'
import { roomPointToHouse } from './sharedWalls'
import { ceilingOutlines } from './stairs'
import { isPlannable } from './wallPlan'
import { WALL_THICKNESS } from './wallGeometry'

const EPS = 1e-7 // metres
const MIN_PIECE_WIDTH = 0.02 // a sliver of roof thinner than this (two surfaces that nearly meet) is not drawn
const MIN_PARAPET = 0.05 // the shortest stretch of edge wall worth building
const PROBE = 0.02 // how far inside an edge to look to see what is there

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

// ---- polygons: lists of [x, y]

// twice the signed area: positive when the points run anticlockwise (with y up; on the plan, with y down, that is clockwise on screen)
const twiceArea = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length]
  return sum + (x * ny - nx * y)
}, 0)

const area = (points) => Math.abs(twiceArea(points)) / 2
const anticlockwise = (points) => (twiceArea(points) < 0 ? [...points].reverse() : points)

// the points without a point that repeats the one before it (or the last one repeating the first)
function distinct(points) {
  const kept = points.filter(([x, y], i) => {
    const [px, py] = points[(i + points.length - 1) % points.length]
    return Math.hypot(x - px, y - py) > 1e-9
  })
  return kept.length >= 3 ? kept : []
}

function perimeter(points) {
  return points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length]
    return sum + Math.hypot(nx - x, ny - y)
  }, 0)
}

function inside(polygon, [x, y]) {
  let isIn = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [px, py] = polygon[i]
    const [qx, qy] = polygon[j]
    if (py > y !== qy > y && x < ((qx - px) * (y - py)) / (qy - py) + px) isIn = !isIn
  }
  return isIn
}

// Every point moved sideways by `distance`, to the left of the way the outline runs (to the right when negative), with the
// corners mitred so the edges stay parallel to what they were.
export function shiftedOutline(points, distance) {
  const n = points.length
  const lefts = points.map(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % n]
    const length = Math.hypot(nx - x, ny - y) || 1
    return [-(ny - y) / length, (nx - x) / length]
  })
  return points.map(([x, y], i) => {
    const [ax, ay] = lefts[(i + n - 1) % n]
    const [bx, by] = lefts[i]
    const scale = distance / Math.max(1 + ax * bx + ay * by, 0.3) // (a very sharp corner is not mitred all the way out)
    return [x + (ax + bx) * scale, y + (ay + by) * scale]
  })
}

// the outline grown outwards by `distance`
export const grownOutline = (points, distance) => shiftedOutline(anticlockwise(points), -distance)

function isConvex(points) {
  return points.every(([x, y], i) => {
    const [px, py] = points[(i + points.length - 1) % points.length]
    const [nx, ny] = points[(i + 1) % points.length]
    return (x - px) * (ny - y) - (y - py) * (nx - x) >= -EPS
  })
}

// an anticlockwise polygon as convex pieces: itself if it is convex, else triangles
function convexPieces(points) {
  if (isConvex(points)) return [points]
  const triangles = ShapeUtils.triangulateShape(points.map(([x, y]) => new Vector2(x, y)), [])
  return triangles.map((corners) => anticlockwise(corners.map((i) => points[i]))).filter((piece) => area(piece) > EPS)
}

// how far a point is to the left of the line from a to b (to the right when negative)
function leftOf([ax, ay], [bx, by], [px, py]) {
  return ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / (Math.hypot(bx - ax, by - ay) || 1)
}

const usable = (points) => {
  const kept = distinct(points)
  return kept.length >= 3 && area(kept) > 1e-6 ? kept : null
}

// a convex polygon cut along the line from a to b: the part to its left, and the part to its right (each null when nothing of it is left)
function cutAlong(points, a, b) {
  const sides = points.map((p) => leftOf(a, b, p))
  const left = []
  const right = []
  points.forEach((p, i) => {
    const j = (i + 1) % points.length
    if (sides[i] >= -EPS) left.push(p)
    if (sides[i] <= EPS) right.push(p)
    if ((sides[i] > EPS && sides[j] < -EPS) || (sides[i] < -EPS && sides[j] > EPS)) {
      const t = sides[i] / (sides[i] - sides[j])
      const crossing = [p[0] + (points[j][0] - p[0]) * t, p[1] + (points[j][1] - p[1]) * t]
      left.push(crossing)
      right.push(crossing)
    }
  })
  return { left: usable(left), right: usable(right) }
}

const boxOf = (points) => ({
  minX: Math.min(...points.map((p) => p[0])),
  maxX: Math.max(...points.map((p) => p[0])),
  minY: Math.min(...points.map((p) => p[1])),
  maxY: Math.max(...points.map((p) => p[1])),
})

// what is left of a convex piece when a convex `clip` (both anticlockwise) is taken away: convex pieces
function takeAway(piece, clip) {
  const a = boxOf(piece)
  const b = boxOf(clip)
  if (a.maxX <= b.minX + EPS || a.minX >= b.maxX - EPS || a.maxY <= b.minY + EPS || a.minY >= b.maxY - EPS) return [piece]
  const edges = clip.map((p, i) => [p, clip[(i + 1) % clip.length]])
  if (edges.some(([from, to]) => piece.every((p) => leftOf(from, to, p) <= EPS))) return [piece] // wholly outside one of its edges
  const left = []
  let rest = piece
  for (const [from, to] of edges) {
    const { left: kept, right: cut } = cutAlong(rest, from, to) // the clip's inside is on the left of each of its edges
    if (cut) left.push(cut)
    if (!kept) return left
    rest = kept
  }
  return left // (what is left in `rest` is inside the clip: taken away)
}

// ---- the roof of one room, and what takes it away

// the room's outline in house coordinates, anticlockwise (a room is flat-roofed to its walls, which stand half outside it)
export function roomRoofOutline(room) {
  const { width, height } = room
  const local =
    room.shape === 'L'
      ? getLPolygon(width, height, room.notchWidth ?? 0, room.notchHeight ?? 0)
      : room.shape === 'quad'
        ? getQuadPolygon(quadCornersOf(room))
        : [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]
  const points = distinct(local.map((p) => {
    const at = roomPointToHouse(room, p.x, p.y)
    return [at.x, at.y]
  }))
  if (points.length < 3 || area(points) < 1e-6) return null
  // (a turned or four-sided room's walls are built just inside its outline, the others are centred on it: see wallPlan.js)
  const half = isPlannable(room) ? (isNumber(room.wallThickness) ? room.wallThickness : WALL_THICKNESS) / 2 : 0
  return half > 0 ? grownOutline(points, half) : anticlockwise(points)
}

// the stairs of a room open its ceiling: where they come up to a floor above, that floor has the opening too; where nothing is
// above them (a stair up to the terrace) the roof is left open
function stairOpenings(room) {
  return ceilingOutlines(room).flatMap((outline) => {
    const points = distinct(outline.map((p) => {
      const at = roomPointToHouse(room, p.x, p.y)
      return [at.x, at.y]
    }))
    return points.length >= 3 ? convexPieces(anticlockwise(points)) : []
  })
}

// where the points of `shape`'s edges cross the stretch from a to b, as fractions along it (0 to 1), and where its corners lie on it
function cutsAlong(a, b, polygon) {
  const rx = b[0] - a[0]
  const ry = b[1] - a[1]
  const length = Math.hypot(rx, ry)
  const found = []
  polygon.forEach((c, i) => {
    const d = polygon[(i + 1) % polygon.length]
    const sx = d[0] - c[0]
    const sy = d[1] - c[1]
    const denominator = rx * sy - ry * sx
    if (Math.abs(denominator) > 1e-12) {
      const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / denominator
      const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / denominator
      if (t > 0 && t < 1 && u >= -1e-9 && u <= 1 + 1e-9) found.push(t)
    }
    const t = ((c[0] - a[0]) * rx + (c[1] - a[1]) * ry) / (length * length) // (a corner lying on the stretch, as when two edges run along each other)
    if (t > 0 && t < 1 && Math.abs(leftOf(a, b, c)) < 1e-6) found.push(t)
  })
  return found
}

// the edge wall: along the outline of everything `mine` covers, except where a room above stands over it
function parapetsAround(mine, above) {
  const loops = mergedOutlines(mine.map((m) => m.outline)).filter((loop) => loop.closed && loop.points.length >= 3)
  const quads = []
  loops.forEach(({ points }) => {
    const innerEdge = shiftedOutline(points, PARAPET_THICKNESS) // the covered side is on the left of every loop
    points.forEach((from, i) => {
      const j = (i + 1) % points.length
      const to = points[j]
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      if (length < MIN_PARAPET) return
      const stops = [0, 1, ...above.flatMap((shape) => cutsAlong(from, to, shape.outline))].sort((x, y) => x - y)
      const left = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length]
      const at = (s, along) => [along[0][0] + (along[1][0] - along[0][0]) * s, along[0][1] + (along[1][1] - along[0][1]) * s]
      stops.slice(1).forEach((end, k) => {
        const start = stops[k]
        if ((end - start) * length < MIN_PARAPET) return
        const middle = at((start + end) / 2, [from, to])
        const probe = [middle[0] + left[0] * PROBE, middle[1] + left[1] * PROBE]
        if (above.some((shape) => inside(shape.outline, probe))) return // a room above stands here: its wall rises from the roof
        const on = mine.find((m) => inside(m.outline, [middle[0] + left[0] * 0.1, middle[1] + left[1] * 0.1])) ?? null
        const inner = [innerEdge[i], innerEdge[j]]
        quads.push({
          quad: [at(start, [from, to]), at(end, [from, to]), at(end, inner), at(start, inner)],
          color: on?.room.exteriorColor ?? on?.room.wallColor ?? null,
        })
      })
    })
  })
  return quads
}

// What `roofPlan` needs of the rooms, and nothing else: the roof does not change when a chair is moved, so a view that
// remembers this as text redraws it only when the shape of the house or what it is painted changes.
export function roofInputs(rooms) {
  return rooms.map((room) => ({
    level: room.level,
    x: room.x, y: room.y, width: room.width, height: room.height, rotation: room.rotation,
    shape: room.shape, notchWidth: room.notchWidth, notchHeight: room.notchHeight, corners: room.corners,
    wallThickness: room.wallThickness, wallColor: room.wallColor, exteriorColor: room.exteriorColor,
    stairs: room.stairs,
  }))
}

// the roof of the whole house: [{ level, pieces: [[[x, y], …], …], parapets: [{ quad: [[x, y] × 4], color }] }], lowest floor first
export function roofPlan(rooms) {
  const shapes = rooms
    .filter((room) => [room.x, room.y, room.width, room.height].every(isNumber) && room.width > 0 && room.height > 0)
    .map((room) => ({ room, level: levelOf(room), outline: roomRoofOutline(room) }))
    .filter((shape) => shape.outline)
  const levels = [...new Set(shapes.map((shape) => shape.level))].sort((a, b) => a - b)

  return levels.flatMap((level) => {
    const mine = shapes.filter((shape) => shape.level === level)
    const above = shapes.filter((shape) => shape.level > level)
    const taken = [...above.flatMap((shape) => convexPieces(shape.outline)), ...mine.flatMap((shape) => stairOpenings(shape.room))]
    const pieces = taken
      .reduce((left, clip) => left.flatMap((piece) => takeAway(piece, clip)), mine.flatMap((shape) => convexPieces(shape.outline)))
      .filter((piece) => (2 * area(piece)) / perimeter(piece) >= MIN_PIECE_WIDTH) // (about the width, for a long thin piece)
    const parapets = pieces.length > 0 ? parapetsAround(mine, above) : []
    return pieces.length > 0 ? [{ level, pieces, parapets }] : []
  })
}
