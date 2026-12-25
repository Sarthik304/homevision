// The 2D plan draws walls the way an architect does: as solid masonry of their real thickness, cut where
// a door or window opens. This turns a planned wall (the same boxes the 3D view builds — see wallPlan.js)
// into flat rectangles for the plan, so the two views always agree.

import { pieceFace } from './wallGeometry'

const EPS = 1e-6

// [a, b] with the stretches in `cuts` ([[start, end], …]) taken out
function without(a, b, cuts) {
  const pieces = []
  let cursor = a
  ;[...cuts]
    .sort((x, y) => x[0] - y[0])
    .forEach(([start, end]) => {
      if (start - cursor > EPS) pieces.push([cursor, Math.min(start, b)])
      cursor = Math.max(cursor, end)
    })
  if (b - cursor > EPS) pieces.push([cursor, b])
  return pieces.filter(([from, to]) => to - from > EPS)
}

// where an opening (door or window) sits along a wall, in metres from the wall's start
export function openingRange(length, { offset, width }) {
  const w = Math.min(width, length)
  const start = Math.max(0, offset * length - w / 2)
  return [start, Math.min(length, start + w)]
}

// The `offset` (0 to 1, the middle of the opening along its wall) for an opening of `width` that has been dragged so its middle
// is `along` from the wall's start (all in the same units as `length`): kept wholly on the wall, to the thousandth.
// An opening as wide as the wall can only be in the middle.
export function slidOffset(length, width, along) {
  if (length <= 0) return 0.5
  const half = Math.min(width, length) / 2
  const centre = Math.min(length - half, Math.max(half, along))
  return Math.round((centre / length) * 1000) / 1000
}

// -> [{ x, y, w, h }] in metres, measured from the room's top-left corner (the origin of its group in
// the plan), covering the wall's masonry except where `openings` ([{ offset, width }]) cut through it
export function wallMasonryRects(room, def, openings = []) {
  const [, phi] = def.rotation
  const cos = Math.cos(phi)
  const sin = Math.sin(phi)
  const cuts = openings.map((o) => openingRange(def.length, o))
  const rects = []
  def.layers.forEach((layer) => {
    without(layer.s0, layer.s1, cuts).forEach(([a, b]) => {
      const xs = []
      const ys = []
      ;[a, b].forEach((s) =>
        [layer.d0, layer.d1].forEach((d) => {
          const along = s - def.length / 2
          xs.push(room.width / 2 + def.position[0] + along * cos + d * sin)
          ys.push(room.height / 2 + def.position[2] - along * sin + d * cos)
        })
      )
      const x = Math.min(...xs)
      const y = Math.min(...ys)
      rects.push({ x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y })
    })
  })
  return rects
}

// -> [[{ x, y }, …], …] in metres, measured from the room's top-left corner like the rectangles above: the same
// masonry as outlines, which is what a wall with slanted ends needs (a four-sided room's corners are mitres).
// Each piece is the outline of one box of the wall between its openings, outer face first.
export function wallMasonryPolygons(room, def, openings = []) {
  const [, phi] = def.rotation
  const cos = Math.cos(phi)
  const sin = Math.sin(phi)
  const cuts = openings.map((o) => openingRange(def.length, o))
  const point = (s, d) => {
    const along = s - def.length / 2
    return { x: room.width / 2 + def.position[0] + along * cos + d * sin, y: room.height / 2 + def.position[2] - along * sin + d * cos }
  }
  return def.layers.flatMap((layer) =>
    without(layer.s0, layer.s1, cuts).map(([a, b]) => {
      const [faceFrom, faceTo] = layer.i0 === undefined ? [a, b] : pieceFace(layer, a, b, def.length)
      return [point(a, layer.d0), point(b, layer.d0), point(faceTo, layer.d1), point(faceFrom, layer.d1)]
    })
  )
}

// points along a door's swing: a quarter circle from the closed leaf (along the wall) to the open
// one (square to it, into the room), hinged at `hinge`; `along` and `into` are unit vectors
export function doorSwingPoints(hinge, along, into, radius, steps = 14) {
  const points = []
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * (Math.PI / 2)
    points.push(hinge[0] + radius * (Math.cos(angle) * along[0] + Math.sin(angle) * into[0]))
    points.push(hinge[1] + radius * (Math.cos(angle) * along[1] + Math.sin(angle) * into[1]))
  }
  return points
}
